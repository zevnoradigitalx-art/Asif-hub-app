import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Layers,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  fetchActiveCategories,
  fetchPublicApps,
  isApkDownloadAvailable,
} from '../services/apiClient';
import { AppRecord, CategorySummary } from '../types/app';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { SeoHead } from '../components/SeoHead';

const HERO_IMAGE = '/src/assets/images/hero_apphub_platform_1796788693054.jpg';

export function HomePage() {
  const [heroImgError, setHeroImgError] = useState(false);
  const [featuredApps, setFeaturedApps] = useState<AppRecord[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublicApps({ featured: true, pageSize: 6 }),
      fetchActiveCategories(),
    ])
      .then(([featuredRes, catList]) => {
        if (!active) return;
        setFeaturedApps(featuredRes.items);
        setCategories(catList);
      })
      .catch(() => {
        // Catalog explorer handles explicit error state
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <SeoHead
        title="Asif AppHub – Discover. Download. Enjoy. | Android APK Platform"
        description="Explore useful Android applications designed to make your everyday life easier. Browse app specifications, release notes, and direct APK downloads on Asif AppHub."
        path="/"
      />

      {/* Hero Section */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-cyan-700">
                Asif AppHub · Discover. Download. Enjoy.
              </p>

              <h1
                className="mt-3 font-display font-bold tracking-tight text-[#0B192C] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08 }}
              >
                Discover Apps. Simplify Your Life.
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Explore useful Android applications designed to make your everyday life easier.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#all-applications"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
                >
                  <span>Explore Apps</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <Link
                  to="/categories"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
                >
                  <span>Browse Categories</span>
                </Link>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200/90 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="text-xs text-slate-500">Platform</p>
                  <p className="mt-0.5 text-sm font-display font-semibold text-[#0B192C]">
                    Android APK
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Downloads</p>
                  <p className="mt-0.5 text-sm font-display font-semibold text-[#0B192C]">
                    Direct &amp; Free
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Access</p>
                  <p className="mt-0.5 text-sm font-display font-semibold text-[#0B192C]">
                    No Login Required
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] sm:min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Matte navy Android smartphone on minimalist stone and aluminum studio surface"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#0B192C] to-[#132a47] text-white text-center">
                    <Smartphone className="w-12 h-12 text-cyan-400 mb-3" />
                    <p className="font-display font-semibold text-lg">Asif AppHub</p>
                    <p className="text-sm text-slate-300 mt-1">
                      Discover. Download. Enjoy.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Applications */}
      {!loadingInitial && featuredApps.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#0B192C]">
                Featured Applications
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-slate-600">
                Highlighted Android releases with dedicated specification pages and direct downloads.
              </p>
            </div>
            <Link
              to="/apps"
              className="text-sm font-semibold text-cyan-700 hover:text-cyan-800 whitespace-nowrap inline-flex items-center gap-1"
            >
              <span>View all apps</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {featuredApps.map((app) => {
              const apkAvailable = isApkDownloadAvailable(app);
              return (
                <article
                  key={app.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6"
                >
                  <div className="flex flex-col sm:flex-row items-start gap-5">
                    <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {app.logo ? (
                        <img
                          src={app.logo}
                          alt={`${app.name} application icon`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Smartphone className="w-8 h-8 text-[#0B192C]" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-cyan-700">
                        {app.category} · Featured Release
                      </p>
                      <h3 className="mt-1 text-xl font-display font-bold text-[#0B192C]">
                        <Link
                          to={`/apps/${app.slug}`}
                          className="hover:text-cyan-700 transition-colors"
                        >
                          {app.name}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        {app.fullDescription}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-500 tabular-nums">
                        <span>Version {app.version}</span>
                        <span aria-hidden="true">·</span>
                        <span>{app.apkSize}</span>
                        <span aria-hidden="true">·</span>
                        <span>{app.packageId}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <div className="inline-flex items-center gap-2 text-xs font-medium">
                      {apkAvailable ? (
                        <>
                          <CheckCircle2
                            className="w-4 h-4 text-cyan-700"
                            aria-hidden="true"
                          />
                          <span className="text-cyan-800">Direct APK Ready</span>
                        </>
                      ) : (
                        <>
                          <Clock
                            className="w-4 h-4 text-slate-500"
                            aria-hidden="true"
                          />
                          <span className="text-slate-600">
                            Download Currently Unavailable
                          </span>
                        </>
                      )}
                    </div>

                    <Link
                      to={`/apps/${app.slug}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-display font-bold text-[#0B192C]">
                  Direct APK Publishing Standard
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Every application published on Asif AppHub maintains its own shareable URL, verified package identifier, and direct APK download workflow. Create a free account anytime to save favourite apps and view your personal download history.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
                <Link
                  to="/register"
                  className="text-sm font-semibold text-cyan-700 hover:text-cyan-800 transition-colors whitespace-nowrap"
                >
                  Create Free Account &rarr;
                </Link>
                <Link
                  to="/about"
                  className="text-sm font-medium text-[#0B192C] hover:text-cyan-700 transition-colors whitespace-nowrap"
                >
                  About Asif AppHub
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categories Section */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#0B192C]">
                Browse by Category
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-slate-600">
                Active categories containing published Android applications.
              </p>
            </div>
            <Link
              to="/categories"
              className="text-sm font-semibold text-cyan-700 hover:text-cyan-800 whitespace-nowrap inline-flex items-center gap-1"
            >
              <span>All Categories</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/apps?category=${encodeURIComponent(category.slug)}`}
                className="group bg-white border border-slate-200 hover:border-cyan-600/60 rounded-xl p-6 transition-all duration-150 hover:shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0B192C] group-hover:bg-[#0B192C] group-hover:text-cyan-400 transition-colors flex items-center justify-center">
                      <FolderKanban className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-mono font-medium text-slate-500 tabular-nums">
                      {category.appCount} {category.appCount === 1 ? 'App' : 'Apps'}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-display font-semibold text-[#0B192C] group-hover:text-cyan-700 transition-colors">
                    {category.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {category.description}
                  </p>
                </div>

                <span className="text-xs font-semibold text-cyan-700 inline-flex items-center gap-1">
                  <span>Explore category</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* All Applications Catalog */}
      <section
        id="all-applications"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-cyan-700 mb-1.5">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Application Directory</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#0B192C]">
              All Applications
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">
              Search by name, category, or description and inspect full release details.
            </p>
          </div>
        </div>

        <CatalogExplorer pageSize={8} />
      </section>
    </>
  );
}
