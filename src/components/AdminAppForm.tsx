import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  PackageCheck,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  checkAdminSlugAvailability,
  createAdminApp,
  deleteAdminApp,
  fetchPublicConfig,
  resolveGitHubRelease,
  toggleAdminAppPublish,
  updateAdminApp,
  uploadAdminImage,
} from '../services/apiClient';
import {
  AppFaqItem,
  AppRecord,
  AppScreenshot,
  CategorySummary,
  GitHubApkAsset,
} from '../types/app';
import { AppPreviewModal } from './AppPreviewModal';

interface AdminAppFormProps {
  token: string;
  categories: CategorySummary[];
  initialApp?: AppRecord | null;
  publicDomain?: string;
  onSaved: (app: AppRecord, action: 'draft' | 'published' | 'updated' | 'unpublished') => void;
  onDeleted?: (deletedId: string) => void;
  onCancel?: () => void;
}

const DEFAULT_INSTALL_STEPS = [
  'Tap Download APK above to start downloading the Android package.',
  'Save the .apk file to your Android smartphone or tablet.',
  'Open the downloaded APK from your browser notifications or Downloads folder.',
  'If prompted by Android, allow installation from this source in device settings.',
  'Confirm the package name and tap Install.',
];

function toSlug(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function validateClientApkUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return 'APK Direct Download URL is required before publishing.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'APK URL must start with https:// or http://.';
    }
    if (
      (parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com') &&
      /\/releases\/(tag|latest)\b/i.test(parsed.pathname)
    ) {
      return 'Do not paste a GitHub Release page (/releases/tag/...). Paste it in the GitHub Release URL field above and click "Fetch APK from Release", or use the direct .apk asset URL.';
    }
    if (!parsed.pathname.toLowerCase().endsWith('.apk')) {
      return 'Direct APK URL must point to a .apk asset file (ending in .apk). Arbitrary web links are not accepted.';
    }
    return null;
  } catch {
    return 'Please enter a valid direct APK download URL.';
  }
}

export function AdminAppForm({
  token,
  categories,
  initialApp,
  publicDomain,
  onSaved,
  onDeleted,
  onCancel,
}: AdminAppFormProps) {
  const isEditing = Boolean(initialApp);
  const isAlreadyPublished = Boolean(initialApp?.published);

  // Basic Information
  const [name, setName] = useState(initialApp?.name ?? '');
  const [slug, setSlug] = useState(initialApp?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialApp));
  const [shortDescription, setShortDescription] = useState(
    initialApp?.shortDescription ?? '',
  );
  const [fullDescription, setFullDescription] = useState(
    initialApp?.fullDescription ?? '',
  );
  const [categoryId, setCategoryId] = useState(
    initialApp?.categoryId ?? categories[0]?.id ?? '',
  );
  const [platform, setPlatform] = useState(initialApp?.platform ?? 'Android');
  const [packageId, setPackageId] = useState(initialApp?.packageId ?? '');
  const [version, setVersion] = useState(initialApp?.version ?? '1.0.0');
  const [apkSize, setApkSize] = useState(initialApp?.apkSize ?? '');
  const [minimumAndroidVersion, setMinimumAndroidVersion] = useState(
    initialApp?.minimumAndroidVersion ?? 'Android 8.0+',
  );
  const [compatibility, setCompatibility] = useState(
    initialApp?.compatibility ?? 'Android smartphones & tablets',
  );
  const [releaseDate, setReleaseDate] = useState(
    initialApp?.releaseDate ?? 'v1.0.0',
  );

  // Media
  const [logo, setLogo] = useState(initialApp?.logo ?? '');
  const [screenshots, setScreenshots] = useState<AppScreenshot[]>(
    initialApp?.screenshots ?? [],
  );

  // APK Download Info
  const [apkDownloadUrl, setApkDownloadUrl] = useState(
    initialApp?.apkDownloadUrl ?? '',
  );
  const [githubReleaseUrl, setGithubReleaseUrl] = useState(
    initialApp?.githubReleaseUrl ?? '',
  );
  const [downloadButtonText, setDownloadButtonText] = useState(
    initialApp?.downloadButtonText ?? 'Download APK',
  );

  // App Details
  const [features, setFeatures] = useState<string[]>(
    initialApp?.features?.length ? initialApp.features : [''],
  );
  const [whatsNewText, setWhatsNewText] = useState(
    initialApp?.whatsNew?.[0]?.notes?.join('\n') ?? '',
  );
  const [installationInstructions, setInstallationInstructions] = useState<string[]>(
    initialApp?.installationInstructions?.length
      ? initialApp.installationInstructions
      : DEFAULT_INSTALL_STEPS,
  );
  const [privacyUrl, setPrivacyUrl] = useState(
    initialApp?.privacyUrl ?? '/privacy',
  );
  const [privacySummary, setPrivacySummary] = useState(
    initialApp?.privacySummary ?? '',
  );
  const [faq, setFaq] = useState<AppFaqItem[]>(initialApp?.faq ?? []);
  const [featured, setFeatured] = useState(initialApp?.featured ?? false);

  // Slug uniqueness state
  const [slugCheck, setSlugCheck] = useState<{
    checking: boolean;
    available: boolean;
    reason: string;
    suggestedSlug: string;
  }>({
    checking: false,
    available: true,
    reason: '',
    suggestedSlug: '',
  });

  // GitHub Release API Resolution State
  const [resolvedDomain, setResolvedDomain] = useState(
    publicDomain || 'https://asifapphub.netlify.app',
  );
  const [resolvingRelease, setResolvingRelease] = useState(false);
  const [releaseError, setReleaseError] = useState('');
  const [releaseSummary, setReleaseSummary] = useState<{
    tag: string;
    repo: string;
    assets: GitHubApkAsset[];
  } | null>(null);

  // UI & Modal states
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingShots, setUploadingShots] = useState(false);
  const [replacingShotIndex, setReplacingShotIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (publicDomain) {
      setResolvedDomain(publicDomain);
      return;
    }
    fetchPublicConfig()
      .then((cfg) => {
        if (cfg.publicDomain) setResolvedDomain(cfg.publicDomain);
      })
      .catch(() => {
        // Keep default fallback domain
      });
  }, [publicDomain]);

  // Reset state if initialApp switches
  useEffect(() => {
    setName(initialApp?.name ?? '');
    setSlug(initialApp?.slug ?? '');
    setSlugTouched(Boolean(initialApp));
    setShortDescription(initialApp?.shortDescription ?? '');
    setFullDescription(initialApp?.fullDescription ?? '');
    setCategoryId(initialApp?.categoryId ?? categories[0]?.id ?? '');
    setPlatform(initialApp?.platform ?? 'Android');
    setPackageId(initialApp?.packageId ?? '');
    setVersion(initialApp?.version ?? '1.0.0');
    setApkSize(initialApp?.apkSize ?? '');
    setMinimumAndroidVersion(initialApp?.minimumAndroidVersion ?? 'Android 8.0+');
    setCompatibility(initialApp?.compatibility ?? 'Android smartphones & tablets');
    setReleaseDate(initialApp?.releaseDate ?? 'v1.0.0');
    setLogo(initialApp?.logo ?? '');
    setScreenshots(initialApp?.screenshots ?? []);
    setApkDownloadUrl(initialApp?.apkDownloadUrl ?? '');
    setGithubReleaseUrl(initialApp?.githubReleaseUrl ?? '');
    setDownloadButtonText(initialApp?.downloadButtonText ?? 'Download APK');
    setFeatures(initialApp?.features?.length ? initialApp.features : ['']);
    setWhatsNewText(initialApp?.whatsNew?.[0]?.notes?.join('\n') ?? '');
    setInstallationInstructions(
      initialApp?.installationInstructions?.length
        ? initialApp.installationInstructions
        : DEFAULT_INSTALL_STEPS,
    );
    setPrivacyUrl(initialApp?.privacyUrl ?? '/privacy');
    setPrivacySummary(initialApp?.privacySummary ?? '');
    setFaq(initialApp?.faq ?? []);
    setFeatured(initialApp?.featured ?? false);
    setReleaseSummary(null);
    setReleaseError('');
    setError('');
  }, [initialApp, categories]);

  // Debounced live slug availability check
  useEffect(() => {
    const clean = slug.trim();
    if (!clean) {
      setSlugCheck({ checking: false, available: false, reason: '', suggestedSlug: '' });
      return;
    }

    let active = true;
    setSlugCheck((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(() => {
      checkAdminSlugAvailability(token, clean, initialApp?.id)
        .then((res) => {
          if (!active) return;
          setSlugCheck({
            checking: false,
            available: res.available,
            reason: res.reason,
            suggestedSlug: res.suggestedSlug,
          });
        })
        .catch(() => {
          if (active) setSlugCheck((prev) => ({ ...prev, checking: false }));
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug, token, initialApp?.id]);

  const generatedPath = `/apps/${slug || toSlug(name) || 'app-slug'}`;
  const fullGeneratedUrl = `${resolvedDomain.replace(/\/+$/, '')}${generatedPath}`;

  const selectedCategoryName =
    categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized';

  const apkUrlWarning = useMemo(() => {
    if (!apkDownloadUrl.trim()) return null;
    return validateClientApkUrl(apkDownloadUrl);
  }, [apkDownloadUrl]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) {
      setSlug(toSlug(val));
    }
  };

  const handleSelectApkAsset = (asset: GitHubApkAsset, resolvedTag?: string) => {
    setApkDownloadUrl(asset.browserDownloadUrl);
    if (asset.sizeFormatted && asset.sizeFormatted !== 'Unknown size') {
      setApkSize(asset.sizeFormatted);
    }
    if (resolvedTag) {
      const cleanTag = resolvedTag.replace(/^v/i, '');
      if (cleanTag && (!version.trim() || version.trim() === '1.0.0')) {
        setVersion(cleanTag);
        setReleaseDate(resolvedTag.startsWith('v') ? resolvedTag : `v${cleanTag}`);
      }
    }
  };

  const handleResolveGitHubRelease = async () => {
    const trimmed = githubReleaseUrl.trim();
    if (!trimmed) {
      setReleaseError('Paste a GitHub Release URL first.');
      return;
    }
    setReleaseError('');
    setReleaseSummary(null);
    setResolvingRelease(true);
    try {
      const result = await resolveGitHubRelease(token, trimmed);
      setGithubReleaseUrl(result.releaseUrl);
      setReleaseSummary({
        tag: result.tag,
        repo: `${result.owner}/${result.repo}`,
        assets: result.apkAssets,
      });
      handleSelectApkAsset(result.selectedAsset, result.tag);
    } catch (err) {
      setReleaseError(
        err instanceof Error ? err.message : 'Unable to resolve GitHub release APK.',
      );
    } finally {
      setResolvingRelease(false);
    }
  };

  const handleCopyGeneratedUrl = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(fullGeneratedUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingLogo(true);
    try {
      const url = await uploadAdminImage(token, file);
      setLogo(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleMultipleScreenshotsUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setError('');
    setUploadingShots(true);
    try {
      const uploaded: AppScreenshot[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const url = await uploadAdminImage(token, files[i]);
        uploaded.push({
          src: url,
          alt: `${name || 'App'} screenshot ${screenshots.length + i + 1}`,
        });
      }
      setScreenshots((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot upload failed.');
    } finally {
      setUploadingShots(false);
      e.target.value = '';
    }
  };

  const handleReplaceScreenshot = async (
    idx: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setReplacingShotIndex(idx);
    try {
      const url = await uploadAdminImage(token, file);
      setScreenshots((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, src: url } : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to replace screenshot.');
    } finally {
      setReplacingShotIndex(null);
      e.target.value = '';
    }
  };

  const buildPayload = (publishState: boolean) => {
    const cleanFeatures = features.map((f) => f.trim()).filter(Boolean);
    const cleanInstall = installationInstructions.map((s) => s.trim()).filter(Boolean);
    const releaseNotes = whatsNewText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const whatsNew =
      releaseNotes.length > 0
        ? [
            {
              version: version.trim(),
              date: releaseDate.trim() || `v${version.trim()}`,
              notes: releaseNotes,
            },
          ]
        : initialApp?.whatsNew ?? [];

    return {
      name: name.trim(),
      slug: (slug || toSlug(name)).trim(),
      shortDescription: shortDescription.trim(),
      fullDescription: (fullDescription || shortDescription).trim(),
      logo: logo.trim(),
      screenshots,
      categoryId,
      platform: platform.trim() || 'Android',
      version: version.trim(),
      apkSize: apkSize.trim(),
      packageId: packageId.trim(),
      minimumAndroidVersion: minimumAndroidVersion.trim(),
      compatibility: compatibility.trim(),
      apkDownloadUrl: apkDownloadUrl.trim(),
      githubReleaseUrl: githubReleaseUrl.trim(),
      downloadButtonText: downloadButtonText.trim() || 'Download APK',
      installationInstructions: cleanInstall,
      features: cleanFeatures,
      whatsNew,
      privacyUrl: privacyUrl.trim() || '/privacy',
      privacySummary: privacySummary.trim(),
      faq: faq.filter((item) => item.question.trim() && item.answer.trim()),
      published: publishState,
      featured,
      releaseDate: releaseDate.trim() || `v${version.trim()}`,
    };
  };

  const buildPreviewRecord = (): AppRecord => {
    const payload = buildPayload(Boolean(initialApp?.published));
    return {
      id: initialApp?.id ?? 'preview',
      slug: payload.slug || 'preview-slug',
      name: payload.name || 'Untitled Application',
      shortDescription: payload.shortDescription,
      fullDescription: payload.fullDescription,
      logo: payload.logo,
      screenshots: payload.screenshots,
      categoryId: payload.categoryId,
      category: selectedCategoryName,
      version: payload.version,
      apkSize: payload.apkSize,
      packageId: payload.packageId,
      minimumAndroidVersion: payload.minimumAndroidVersion,
      compatibility: payload.compatibility,
      apkDownloadUrl: payload.apkDownloadUrl,
      generatedAppUrl: fullGeneratedUrl,
      platform: payload.platform,
      downloadButtonText: payload.downloadButtonText,
      installationInstructions: payload.installationInstructions,
      features: payload.features,
      whatsNew: payload.whatsNew,
      privacyUrl: payload.privacyUrl,
      privacySummary: payload.privacySummary,
      faq: payload.faq,
      published: payload.published,
      featured: payload.featured,
      releaseDate: payload.releaseDate,
      updatedAt: new Date().toISOString(),
    };
  };

  const validateBeforePublish = (): string | null => {
    if (name.trim().length < 2) return 'Application Name is required.';
    if (!slug.trim()) return 'A valid unique URL Slug is required.';
    if (!slugCheck.available && !slugCheck.checking) {
      return slugCheck.reason || 'This URL slug is already in use.';
    }
    if (!shortDescription.trim()) return 'Short Description is required.';
    if (!fullDescription.trim()) return 'Full Description is required before publishing.';
    if (!categoryId) return 'Category is required.';
    if (!packageId.trim()) return 'Package ID is required.';
    if (!version.trim()) return 'Version is required.';
    if (!apkSize.trim()) return 'APK File Size is required.';

    // Allow keeping the initial EyeCare entry's metadata editable if it is already published without a link,
    // otherwise require a valid direct APK download URL before publishing.
    const requireApkUrl = !(isEditing && isAlreadyPublished && initialApp?.id === 'eyecare-2020' && !apkDownloadUrl.trim());
    if (requireApkUrl) {
      const apkErr = validateClientApkUrl(apkDownloadUrl);
      if (apkErr) return apkErr;
    } else if (apkDownloadUrl.trim()) {
      const apkErr = validateClientApkUrl(apkDownloadUrl);
      if (apkErr) return apkErr;
    }
    return null;
  };

  const handleSaveDraft = async () => {
    setError('');
    if (!name.trim() || !shortDescription.trim() || !version.trim() || !apkSize.trim() || !packageId.trim()) {
      setError('App Name, Short Description, Version, APK Size, and Package ID are required even for drafts.');
      return;
    }
    if (apkDownloadUrl.trim()) {
      const apkErr = validateClientApkUrl(apkDownloadUrl);
      if (apkErr) {
        setError(apkErr);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = buildPayload(false);
      const saved = isEditing
        ? await updateAdminApp(token, initialApp!.id, payload)
        : await createAdminApp(token, payload);
      onSaved(saved, 'draft');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestPublish = () => {
    setError('');
    const validationErr = validateBeforePublish();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setShowPublishConfirm(true);
  };

  const handleConfirmPublish = async () => {
    setShowPublishConfirm(false);
    setError('');
    setSaving(true);
    try {
      const payload = buildPayload(true);
      const saved = isEditing
        ? await updateAdminApp(token, initialApp!.id, payload)
        : await createAdminApp(token, payload);
      onSaved(saved, isAlreadyPublished ? 'updated' : 'published');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    if (!initialApp) return;
    setError('');
    setSaving(true);
    try {
      await toggleAdminAppPublish(token, initialApp.id, false);
      onSaved({ ...initialApp, published: false }, 'unpublished');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unpublish.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialApp) return;
    setShowDeleteConfirm(false);
    setSaving(true);
    try {
      await deleteAdminApp(token, initialApp.id);
      onDeleted?.(initialApp.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete application.');
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-cyan-700">
            Apps Publishing {isEditing ? '· Editing Existing App' : '· New Application'}
          </p>
          <h2 className="mt-1 text-xl font-display font-bold text-[#0B192C]">
            {isEditing ? `Edit & Publish: ${initialApp?.name}` : 'Publish New Application'}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Configure metadata, media, direct APK link, and unique URL slug. Publishing saves permanently to the database and activates the public page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg cursor-pointer"
            >
              Back to List
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview Application</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. Basic Information & Automatic URL Generation */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h3 className="text-base font-display font-bold text-[#0B192C] pb-3 border-b border-slate-200">
          1. Basic Information &amp; Automatic URL
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              App Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Document Studio"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Generated URL Slug * (Editable)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(toSlug(e.target.value));
                }}
                placeholder="document-studio"
                className="flex-1 h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
              />
              {slugTouched && (
                <button
                  type="button"
                  title="Regenerate slug from App Name"
                  onClick={() => {
                    setSlugTouched(false);
                    setSlug(toSlug(name));
                  }}
                  className="h-10 px-3 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto</span>
                </button>
              )}
            </div>

            {/* Read-only Generated App Website URL Preview & Uniqueness Status */}
            <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Generated App Website URL (Read-Only Preview)
              </p>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-[#0B192C] truncate">
                  {fullGeneratedUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyGeneratedUrl}
                  className="inline-flex items-center gap-1 text-cyan-700 hover:text-cyan-900 font-semibold shrink-0 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              {slug.trim() && (
                <div className="text-xs">
                  {slugCheck.checking ? (
                    <span className="text-slate-500">Checking URL availability...</span>
                  ) : slugCheck.available ? (
                    <span className="text-cyan-800 font-medium inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unique URL available</span>
                    </span>
                  ) : (
                    <div className="text-red-700 space-y-1">
                      <p className="font-medium">{slugCheck.reason}</p>
                      {slugCheck.suggestedSlug && (
                        <button
                          type="button"
                          onClick={() => {
                            setSlugTouched(true);
                            setSlug(slugCheck.suggestedSlug);
                          }}
                          className="text-xs font-semibold text-cyan-800 underline cursor-pointer"
                        >
                          Use suggested slug: {slugCheck.suggestedSlug}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
              {isEditing && initialApp?.slug && slug && slug !== initialApp.slug && (
                <p className="text-xs text-amber-700">
                  Changing slug from <code>/apps/{initialApp.slug}</code> will automatically redirect old links to <code>/apps/{slug}</code>.
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Platform
            </label>
            <input
              type="text"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="Android"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Package ID *
            </label>
            <input
              type="text"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="com.asifapphub.documentstudio"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Version *
            </label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              APK File Size *
            </label>
            <input
              type="text"
              value={apkSize}
              onChange={(e) => setApkSize(e.target.value)}
              placeholder="6.20 MB"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Minimum Android Version
            </label>
            <input
              type="text"
              value={minimumAndroidVersion}
              onChange={(e) => setMinimumAndroidVersion(e.target.value)}
              placeholder="Android 8.0+"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Device Compatibility
            </label>
            <input
              type="text"
              value={compatibility}
              onChange={(e) => setCompatibility(e.target.value)}
              placeholder="Android smartphones & tablets"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Short Description * (Shown on App Cards)
            </label>
            <input
              type="text"
              maxLength={300}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Concise one-sentence summary of the Android app"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Full Description *
            </label>
            <textarea
              rows={4}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="Detailed overview of capabilities, privacy posture, and intended use..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>
      </div>

      {/* 2. App Media */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <h3 className="text-base font-display font-bold text-[#0B192C] pb-3 border-b border-slate-200">
          2. App Media (Logo &amp; Screenshots)
        </h3>

        {/* Logo Upload + Preview + Remove/Replace */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-[#0B192C]">
            App Logo
          </label>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
              {logo ? (
                <img
                  src={logo}
                  alt="App logo preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Smartphone className="w-8 h-8 text-slate-400" aria-hidden="true" />
              )}
            </div>

            <div className="flex-1 w-full space-y-2">
              <input
                type="text"
                value={logo}
                onChange={(e) => setLogo(e.target.value)}
                placeholder="Uploaded path (/uploads/...) or HTTPS image URL"
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{logo ? 'Replace Logo' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {logo && (
                  <button
                    type="button"
                    onClick={() => setLogo('')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Logo</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Multiple Screenshots Upload + Preview + Replace/Remove */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                App Screenshots ({screenshots.length})
              </label>
              <p className="text-xs text-slate-500">
                Select one or multiple PNG, JPG, or WebP screenshots.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg cursor-pointer">
              {uploadingShots ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Upload Multiple Screenshots</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={handleMultipleScreenshotsUpload}
                className="hidden"
              />
            </label>
          </div>

          {screenshots.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {screenshots.map((shot, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 flex flex-col"
                >
                  <div className="relative h-40 bg-slate-100">
                    <img
                      src={shot.src}
                      alt={shot.alt}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2.5 space-y-2 bg-white border-t border-slate-200">
                    <input
                      type="text"
                      value={shot.caption ?? ''}
                      onChange={(e) =>
                        setScreenshots((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, caption: e.target.value } : s,
                          ),
                        )
                      }
                      placeholder="Optional caption"
                      className="w-full h-8 px-2.5 border border-slate-200 rounded text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">
                        {replacingShotIndex === idx ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3 h-3" />
                        )}
                        <span>Replace</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleReplaceScreenshot(idx, e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setScreenshots((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. GitHub Release & APK Download Link Integration */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="pb-3 border-b border-slate-200">
          <h3 className="text-base font-display font-bold text-[#0B192C]">
            3. GitHub Release &amp; Direct APK Link Integration
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Paste a GitHub Release Page URL to automatically fetch its compiled <code>.apk</code> release asset via the GitHub Releases API, or paste a direct <code>.apk</code> asset URL below.
          </p>
        </div>

        {/* Option A: GitHub Release Page URL + Auto Resolver */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <label className="block text-xs font-semibold text-[#0B192C]">
            GitHub Release Page URL (Auto-Fetch APK Asset)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={githubReleaseUrl}
              onChange={(e) => setGithubReleaseUrl(e.target.value)}
              placeholder="https://github.com/username/repo/releases/tag/v1.0.0"
              className="flex-1 h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm font-mono"
            />
            <button
              type="button"
              disabled={resolvingRelease}
              onClick={handleResolveGitHubRelease}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-xs sm:text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg cursor-pointer shrink-0 disabled:opacity-60"
            >
              {resolvingRelease ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Resolving APK...</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  <span>Fetch APK from Release</span>
                </>
              )}
            </button>
          </div>

          {releaseError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{releaseError}</span>
            </div>
          )}

          {releaseSummary && (
            <div className="p-3 rounded-lg bg-cyan-50 border border-cyan-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-cyan-950">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <PackageCheck className="w-4 h-4 text-cyan-700" aria-hidden="true" />
                  <span>
                    Found {releaseSummary.assets.length} APK asset
                    {releaseSummary.assets.length > 1 ? 's' : ''} in {releaseSummary.repo} ({releaseSummary.tag})
                  </span>
                </span>
              </div>
              {releaseSummary.assets.length > 1 && (
                <p className="text-xs text-cyan-900">
                  Multiple APK files detected. Select the release APK you want visitors to download:
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {releaseSummary.assets.map((asset) => {
                  const selected = apkDownloadUrl.trim() === asset.browserDownloadUrl;
                  return (
                    <button
                      key={asset.browserDownloadUrl}
                      type="button"
                      onClick={() => handleSelectApkAsset(asset, releaseSummary.tag)}
                      className={`text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white border-cyan-600 ring-1 ring-cyan-600 text-[#0B192C]'
                          : 'bg-white/70 border-slate-200 hover:border-cyan-400 text-slate-700'
                      }`}
                    >
                      <p className="font-mono font-semibold truncate">{asset.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {asset.sizeFormatted} {selected ? '· Selected' : '· Click to select'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Option B: Verified Direct APK Asset URL */}
        <div>
          <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
            Direct APK Asset URL * (Verified Download Target)
          </label>
          <input
            type="url"
            value={apkDownloadUrl}
            onChange={(e) => setApkDownloadUrl(e.target.value)}
            placeholder="https://github.com/username/repo/releases/download/v1.0.0/app-release.apk"
            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm font-mono"
          />
          {apkUrlWarning ? (
            <p className="mt-1.5 text-xs font-medium text-red-700">
              {apkUrlWarning}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500">
              Only direct <code>.apk</code> release asset URLs are saved here. Visitors download directly without being redirected to the GitHub Release page.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Download Button Text
            </label>
            <input
              type="text"
              maxLength={60}
              value={downloadButtonText}
              onChange={(e) => setDownloadButtonText(e.target.value)}
              placeholder="Download APK"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              APK Version
            </label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>
        </div>
      </div>

      {/* 4. App Details (Features, What's New, Installation, FAQ, Privacy) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <h3 className="text-base font-display font-bold text-[#0B192C] pb-3 border-b border-slate-200">
          4. App Details &amp; Documentation
        </h3>

        {/* Main Features List Builder */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#0B192C]">
              Main Features
            </label>
            <button
              type="button"
              onClick={() => setFeatures((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Feature</span>
            </button>
          </div>
          <div className="space-y-2">
            {features.map((feat, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={feat}
                  onChange={(e) =>
                    setFeatures((prev) =>
                      prev.map((f, i) => (i === idx ? e.target.value : f)),
                    )
                  }
                  placeholder={`Feature ${idx + 1}`}
                  className="flex-1 h-9 px-3 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFeatures((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : [''],
                    )
                  }
                  aria-label="Remove feature"
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* What's New */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              What&apos;s New Notes (One per line)
            </label>
            <textarea
              rows={4}
              value={whatsNewText}
              onChange={(e) => setWhatsNewText(e.target.value)}
              placeholder="Initial release&#10;Improved performance&#10;Bug fixes"
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Release Date / Label
            </label>
            <input
              type="text"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              placeholder="v1.0.0"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>
        </div>

        {/* Installation Instructions Builder */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#0B192C]">
              Installation Instructions (Numbered Steps)
            </label>
            <button
              type="button"
              onClick={() => setInstallationInstructions((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Step</span>
            </button>
          </div>
          <div className="space-y-2">
            {installationInstructions.map((step, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-6 text-xs font-mono text-slate-500 text-right shrink-0">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  value={step}
                  onChange={(e) =>
                    setInstallationInstructions((prev) =>
                      prev.map((s, i) => (i === idx ? e.target.value : s)),
                    )
                  }
                  placeholder={`Installation step ${idx + 1}`}
                  className="flex-1 h-9 px-3 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    setInstallationInstructions((prev) =>
                      prev.filter((_, i) => i !== idx),
                    )
                  }
                  aria-label="Remove installation step"
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Builder */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#0B192C]">
              Frequently Asked Questions (FAQ)
            </label>
            <button
              type="button"
              onClick={() =>
                setFaq((prev) => [...prev, { question: '', answer: '' }])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add FAQ</span>
            </button>
          </div>
          {faq.map((item, idx) => (
            <div
              key={idx}
              className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.question}
                  onChange={(e) =>
                    setFaq((prev) =>
                      prev.map((q, i) =>
                        i === idx ? { ...q, question: e.target.value } : q,
                      ),
                    )
                  }
                  placeholder="Question"
                  className="flex-1 h-9 px-2.5 bg-white border border-slate-300 rounded-md text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFaq((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={item.answer}
                onChange={(e) =>
                  setFaq((prev) =>
                    prev.map((q, i) =>
                      i === idx ? { ...q, answer: e.target.value } : q,
                    ),
                  )
                }
                placeholder="Answer"
                className="w-full p-2.5 bg-white border border-slate-300 rounded-md text-xs"
              />
            </div>
          ))}
        </div>

        {/* Privacy Policy URL & Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Privacy Policy URL
            </label>
            <input
              type="text"
              value={privacyUrl}
              onChange={(e) => setPrivacyUrl(e.target.value)}
              placeholder="/privacy"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Privacy Summary
            </label>
            <input
              type="text"
              value={privacySummary}
              onChange={(e) => setPrivacySummary(e.target.value)}
              placeholder="Brief privacy statement for visitors"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0B192C] cursor-pointer">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 accent-cyan-700"
          />
          <span>Feature this application on the public homepage</span>
        </label>
      </div>

      {/* 5. Publish Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isEditing && isAlreadyPublished && (
            <button
              type="button"
              disabled={saving}
              onClick={handleUnpublish}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <EyeOff className="w-4 h-4" aria-hidden="true" />
              <span>Unpublish Application</span>
            </button>
          )}
          {isEditing && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowDeleteConfirm(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Delete Application</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 ml-auto">
          <button
            type="button"
            disabled={saving}
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg cursor-pointer"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Save as Draft</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleRequestPublish}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Rocket className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            )}
            <span>
              {isEditing && isAlreadyPublished
                ? 'Update Published Application'
                : 'Publish Application'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Preview Modal */}
      {showPreview && (
        <AppPreviewModal
          app={buildPreviewRecord()}
          onClose={() => setShowPreview(false)}
        />
      )}

      {/* Publish Confirmation Dialog */}
      {showPublishConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-lg font-display font-bold text-[#0B192C]">
              {isAlreadyPublished
                ? `Update Published App: ${name}?`
                : `Publish ${name} to Asif AppHub?`}
            </h3>
            <p className="text-sm text-slate-600">
              Confirm the publishing details below. Once published, this application becomes immediately accessible on the public website.
            </p>
            <dl className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Application</dt>
                <dd className="font-semibold text-[#0B192C]">{name} (v{version})</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-semibold text-[#0B192C]">{selectedCategoryName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">App Website URL</dt>
                <dd className="font-mono text-cyan-800 break-all text-right">{fullGeneratedUrl}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">APK Direct URL</dt>
                <dd className="font-mono text-slate-700 truncate max-w-[260px]">
                  {apkDownloadUrl || 'Not configured'}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPublishConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Review Form
              </button>
              <button
                type="button"
                onClick={handleConfirmPublish}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg cursor-pointer"
              >
                {isAlreadyPublished ? 'Confirm Update' : 'Confirm & Publish Live'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && initialApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-lg font-display font-bold text-[#0B192C]">
              Delete {initialApp.name}?
            </h3>
            <p className="text-sm text-slate-600">
              This permanently removes <strong>{initialApp.name}</strong> and its version records from the database. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
