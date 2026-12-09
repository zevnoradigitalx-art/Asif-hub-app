import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Heart,
  ImageOff,
  Loader2,
  Share2,
  Shield,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ApiError,
  fetchPublicAppBySlug,
  isApkDownloadAvailable,
  recordAndResolveDownload,
} from '../services/apiClient';
import { AppRecord } from '../types/app';
import { SeoHead } from '../components/SeoHead';
import { NotFoundPage } from './NotFoundPage';

export function AppDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { token, isAuthenticated, favoriteIds, toggleFavorite } = useAuth();

  const [app, setApp] = useState<AppRecord | null>(null);
  const [redirectSlug, setRedirectSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [logoError, setLogoError] = useState(false);
  const [linkActionState, setLinkActionState] = useState<'idle' | 'copied' | 'shared'>('idle');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [favPending, setFavPending] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setRedirectSlug(null);
    setLoadError('');
    setLogoError(false);

    fetchPublicAppBySlug(slug)
      .then((res) => {
        if (!active) return;
        if (res.redirectToSlug) {
          setRedirectSlug(res.redirectToSlug);
          return;
        }
        if (res.app) {
          setApp(res.app);
        } else {
          setNotFound(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load application.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (redirectSlug) {
    return <Navigate to={`/apps/${redirectSlug}`} replace />;
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 flex items-center justify-center gap-3 text-slate-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-cyan-700" />
        <span>Loading application details...</span>
      </div>
    );
  }

  if (notFound) {
    return <NotFoundPage />;
  }

  if (loadError || !app) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <p className="text-base font-semibold text-red-700">
          {loadError || 'Unable to load application.'}
        </p>
        <Link
          to="/apps"
          className="mt-4 inline-block text-sm font-semibold text-cyan-700 hover:underline"
        >
          Return to All Applications
        </Link>
      </div>
    );
  }

  const apkAvailable = isApkDownloadAvailable(app);
  const appPath = `/apps/${app.slug}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const isPreviewHost =
    origin.includes('ais-dev-') || origin.includes('ais-pre-');
  const shareUrl =
    !isPreviewHost && origin
      ? `${origin}${appPath}`
      : app.generatedAppUrl || appPath;
  const seoCanonicalUrl = app.generatedAppUrl || shareUrl;
  const seoImage = app.logo || app.screenshots?.[0]?.src || undefined;
  const isFavorited = favoriteIds.has(app.id);

  const handleDirectDownload = async () => {
    if (!apkAvailable || downloading) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadStatus('Preparing APK download...');

    try {
      const result = await recordAndResolveDownload(app.id, token);
      setDownloadStatus('Starting download...');

      const anchor = document.createElement('a');
      anchor.href = result.downloadUrl;
      anchor.setAttribute('download', `${app.slug}-v${app.version}.apk`);
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      setTimeout(() => {
        setDownloadStatus('Download started. Check your browser downloads.');
        setDownloading(false);
      }, 900);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Unable to start APK download right now.',
      );
      setDownloadStatus('');
      setDownloading(false);
    }
  };

  const handleCopyAppLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      } else if (typeof document !== 'undefined') {
        const temp = document.createElement('input');
        temp.value = shareUrl;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      setLinkActionState('copied');
      setTimeout(() => setLinkActionState('idle'), 2800);
    } catch {
      setLinkActionState('idle');
    }
  };

  const handleShare = async () => {
    const sharePayload = {
      title: `${app.name} – Asif AppHub`,
      text: `${app.name} (v${app.version}): ${app.shortDescription}`,
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(sharePayload);
        setLinkActionState('shared');
        setTimeout(() => setLinkActionState('idle'), 2800);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    await handleCopyAppLink();
  };

  const handleToggleFavorite = async () => {
    if (!isAuthenticated || favPending) return;
    setFavPending(true);
    try {
      await toggleFavorite(app.id);
    } finally {
      setFavPending(false);
    }
  };

  return (
    <>
      <SeoHead
        title={`${app.name} v${app.version} APK – Asif AppHub`}
        description={`${app.shortDescription} Package ID: ${app.packageId}. APK Size: ${app.apkSize}.`}
        path={appPath}
        canonicalUrl={seoCanonicalUrl}
        image={seoImage}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: app.name,
          operatingSystem: 'Android',
          applicationCategory: app.category,
          softwareVersion: app.version,
          fileSize: app.apkSize,
          description: app.fullDescription,
          url: seoCanonicalUrl,
          image: seoImage,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        }}
      />

      {/* Breadcrumb Bar */}
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 overflow-x-auto whitespace-nowrap"
          >
            <Link to="/" className="hover:text-[#0B192C] transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <Link to="/apps" className="hover:text-[#0B192C] transition-colors">
              All Apps
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#0B192C] truncate">{app.name}</span>
          </nav>
        </div>
      </div>

      <article className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-12">
        {/* Top App Overview Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-10 border-b border-slate-200">
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-start gap-6">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
              {!logoError && app.logo ? (
                <img
                  src={app.logo}
                  alt={`${app.name} official icon`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Smartphone
                  className="w-10 h-10 text-[#0B192C]"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-cyan-700">{app.category}</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
                {app.name}
              </h1>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                {app.fullDescription}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono text-slate-500 tabular-nums">
                <span>Version {app.version}</span>
                <span aria-hidden="true">·</span>
                <span>{app.apkSize}</span>
                <span aria-hidden="true">·</span>
                <span>{app.packageId}</span>
              </div>
            </div>
          </div>

          {/* Direct Download & Share Module */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
            {apkAvailable ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleDirectDownload}
                  disabled={downloading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
                >
                  {downloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Preparing APK Download...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {app.downloadButtonText || 'Download APK'} (v{app.version} · {app.apkSize})
                      </span>
                    </>
                  )}
                </button>

                {downloadStatus && (
                  <p
                    role="status"
                    className="text-xs font-medium text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-lg px-3 py-2"
                  >
                    {downloadStatus}
                  </p>
                )}

                {downloadError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                  >
                    {downloadError}
                  </p>
                )}
              </div>
            ) : (
              <div
                role="status"
                className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-display font-semibold text-[#0B192C]">
                      Download Currently Unavailable
                    </p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      The APK package for {app.name} v{app.version} is not currently enabled for download. Check back once the administrator publishes a verified APK link.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyAppLink}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
              >
                {linkActionState === 'copied' ? (
                  <>
                    <Check className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                    <span>App Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                    <span>Copy App Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
              >
                {linkActionState === 'shared' ? (
                  <>
                    <Check className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                    <span>Shared!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                    <span>Share App</span>
                  </>
                )}
              </button>
            </div>

            {linkActionState !== 'idle' && (
              <p
                role="status"
                className="text-xs font-medium text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-lg px-3 py-2"
              >
                {linkActionState === 'copied'
                  ? 'App Link Copied!'
                  : 'App link shared successfully.'}
              </p>
            )}

            <div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  disabled={favPending}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    isFavorited
                      ? 'bg-cyan-50 border-cyan-300 text-cyan-900'
                      : 'bg-white border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFavorited ? 'fill-cyan-600 text-cyan-600' : 'text-cyan-700'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isFavorited ? 'Saved in Favourites' : 'Add to Favourites'}</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 hover:text-[#0B192C] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Heart className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Login to Favourite</span>
                </Link>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 space-y-0.5">
              <p className="font-medium text-slate-600">Individual App Link:</p>
              <p className="font-mono break-all text-[#0B192C]">{shareUrl}</p>
            </div>
          </div>
        </section>

        {/* Technical Specifications */}
        <section>
          <h2 className="text-xl font-display font-bold text-[#0B192C] mb-5">
            Application Specifications
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">Platform</dt>
              <dd className="mt-1 text-sm font-medium text-[#0B192C]">
                {app.platform || 'Android'}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">Latest Version</dt>
              <dd className="mt-1 text-sm font-mono font-semibold text-[#0B192C] tabular-nums">
                {app.version}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">APK File Size</dt>
              <dd className="mt-1 text-sm font-mono font-semibold text-[#0B192C] tabular-nums">
                {app.apkSize}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">Package ID</dt>
              <dd className="mt-1 text-sm font-mono font-semibold text-[#0B192C] break-all">
                {app.packageId}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">Compatibility</dt>
              <dd className="mt-1 text-sm font-medium text-[#0B192C]">
                {app.compatibility}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">
                Minimum Android Version
              </dt>
              <dd className="mt-1 text-sm font-medium text-[#0B192C]">
                {app.minimumAndroidVersion}
              </dd>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <dt className="text-xs font-medium text-slate-500">Release / Updated</dt>
              <dd className="mt-1 text-sm font-mono font-medium text-[#0B192C] tabular-nums">
                {app.releaseDate}
              </dd>
            </div>
          </dl>
        </section>

        {/* Screenshots */}
        <section>
          <h2 className="text-xl font-display font-bold text-[#0B192C] mb-5">
            App Screenshots
          </h2>
          {app.screenshots.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {app.screenshots.map((shot, idx) => (
                <figure
                  key={idx}
                  className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden"
                >
                  <img
                    src={shot.src}
                    alt={shot.alt || `${app.name} screenshot ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-64 object-cover"
                  />
                  {shot.caption && (
                    <figcaption className="px-4 py-2.5 text-xs text-slate-600 border-t border-slate-200">
                      {shot.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-6 py-10 text-center">
              <ImageOff
                className="w-8 h-8 text-slate-400 mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm font-display font-semibold text-[#0B192C]">
                No verified screenshots published yet
              </p>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-lg mx-auto">
                Screenshots will appear here once official interface captures for {app.name} v{app.version} are uploaded.
              </p>
            </div>
          )}
        </section>

        {/* Features & What's New */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-xl font-display font-bold text-[#0B192C] mb-4">
              Main Highlights
            </h2>
            {app.features.length > 0 ? (
              <ul className="space-y-3">
                {app.features.map((feature, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-cyan-700 shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No feature notes listed yet.</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-xl font-display font-bold text-[#0B192C] mb-4">
              What&apos;s New
            </h2>
            {app.whatsNew.length > 0 ? (
              <div className="space-y-5">
                {app.whatsNew.map((release) => (
                  <div key={release.version} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-mono font-semibold text-[#0B192C] tabular-nums">
                        Version {release.version}
                      </span>
                      <span className="text-xs text-slate-500">{release.date}</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5">
                      {release.notes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Release notes pending.</p>
            )}
          </div>
        </section>

        {/* Installation Instructions & Privacy */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
            <h2 className="text-xl font-display font-bold text-[#0B192C] mb-4">
              Installation Instructions
            </h2>
            {app.installationInstructions && app.installationInstructions.length > 0 ? (
              <ol className="space-y-3 text-sm text-slate-700 leading-relaxed list-decimal pl-5">
                {app.installationInstructions.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700 leading-relaxed list-decimal pl-5">
                <li>
                  Tap <strong>{app.downloadButtonText || 'Download APK'}</strong> above when available for{' '}
                  <span className="font-medium text-[#0B192C]">{app.name}</span>.
                </li>
                <li>
                  Save the <code className="text-xs font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">.apk</code> file onto your Android smartphone or tablet.
                </li>
                <li>
                  Open the downloaded APK from your browser notifications or Downloads app.
                </li>
                <li>
                  If prompted by Android, enable &ldquo;Install unknown apps&rdquo; for your browser or file manager.
                </li>
                <li>
                  Verify the package identifier (<code className="text-xs font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">{app.packageId}</code>) and tap Install.
                </li>
              </ol>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 text-cyan-700 mb-2">
                <Shield className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs font-semibold">Privacy &amp; Safety</span>
              </div>
              <h2 className="text-xl font-display font-bold text-[#0B192C] mb-3">
                Privacy Information
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {app.privacySummary ||
                  'Review the Asif AppHub privacy policy and device permission prompts before installing this application.'}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-4">
              <Link
                to={app.privacyUrl}
                className="text-sm font-semibold text-cyan-700 hover:text-cyan-800"
              >
                Read Privacy Policy &rarr;
              </Link>
              <Link
                to="/terms"
                className="text-sm font-medium text-slate-600 hover:text-[#0B192C]"
              >
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        {app.faq && app.faq.length > 0 && (
          <section>
            <h2 className="text-xl font-display font-bold text-[#0B192C] mb-5">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
              {app.faq.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-display font-semibold text-[#0B192C]">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </>
  );
}
