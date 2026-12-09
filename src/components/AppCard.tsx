import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Heart, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isApkDownloadAvailable } from '../services/apiClient';
import { AppRecord } from '../types/app';

interface AppCardProps {
  app: AppRecord;
}

export function AppCard({ app }: AppCardProps) {
  const [imgError, setImgError] = useState(false);
  const [favPending, setFavPending] = useState(false);
  const { isAuthenticated, favoriteIds, toggleFavorite } = useAuth();
  const apkAvailable = isApkDownloadAvailable(app);
  const isFavorited = favoriteIds.has(app.id);

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (favPending) return;
    setFavPending(true);
    try {
      await toggleFavorite(app.id);
    } finally {
      setFavPending(false);
    }
  };

  return (
    <article className="group bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between transition-all duration-150 hover:border-cyan-600/50 hover:shadow-sm">
      <div>
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
            {!imgError && app.logo ? (
              <img
                src={app.logo}
                alt={`${app.name} application icon`}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-[#0B192C]">
                <Smartphone className="w-7 h-7" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-cyan-700 truncate">
                {app.category}
              </p>
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={handleFavorite}
                  disabled={favPending}
                  aria-label={
                    isFavorited
                      ? `Remove ${app.name} from favourites`
                      : `Add ${app.name} to favourites`
                  }
                  className="p-1 rounded-md text-slate-400 hover:text-cyan-700 transition-colors cursor-pointer shrink-0"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFavorited ? 'fill-cyan-600 text-cyan-600' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
            <h3 className="mt-0.5 text-base font-display font-semibold text-[#0B192C] truncate">
              <Link
                to={`/apps/${app.slug}`}
                className="hover:text-cyan-700 transition-colors focus-visible:outline-none focus-visible:underline"
              >
                {app.name}
              </Link>
            </h3>
            <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
              v{app.version} · {app.apkSize}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600 leading-relaxed line-clamp-2">
          {app.shortDescription}
        </p>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium min-w-0">
          {apkAvailable ? (
            <>
              <CheckCircle2
                className="w-3.5 h-3.5 text-cyan-700 shrink-0"
                aria-hidden="true"
              />
              <span className="text-cyan-800 truncate">APK Available</span>
            </>
          ) : (
            <>
              <Clock
                className="w-3.5 h-3.5 text-slate-500 shrink-0"
                aria-hidden="true"
              />
              <span className="text-slate-600 truncate">Unavailable</span>
            </>
          )}
        </div>

        <Link
          to={`/apps/${app.slug}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
        >
          <span>View Details</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
