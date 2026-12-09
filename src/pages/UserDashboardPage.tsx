import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  Heart,
  History,
  Loader2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchUserDownloads,
  fetchUserFavorites,
} from '../services/apiClient';
import { AppRecord, DownloadRecord } from '../types/app';
import { SeoHead } from '../components/SeoHead';

export function UserPanelNav() {
  const links = [
    { to: '/user/dashboard', label: 'Overview', icon: User },
    { to: '/user/favorites', label: 'Favourite Apps', icon: Heart },
    { to: '/user/download-history', label: 'Download History', icon: History },
    { to: '/user/profile', label: 'Profile Settings', icon: User },
  ];

  return (
    <nav
      aria-label="User Account Navigation"
      className="flex items-center gap-2 overflow-x-auto pb-1"
    >
      {links.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
              }`
            }
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

export function UserDashboardPage() {
  const { user, token } = useAuth();
  const [favorites, setFavorites] = useState<AppRecord[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([fetchUserFavorites(token), fetchUserDownloads(token)])
      .then(([favList, dlList]) => {
        if (!active) return;
        setFavorites(favList);
        setDownloads(dlList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <>
      <SeoHead
        title="My Dashboard | Asif AppHub"
        description="View your Asif AppHub profile, favourite Android applications, and download history."
        path="/user/dashboard"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
          <div>
            <p className="text-xs font-semibold text-cyan-700">User Dashboard</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#0B192C]">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{user?.email}</p>
          </div>
          <UserPanelNav />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-10">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-700" />
            <span>Loading your account activity...</span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Favourite Apps</p>
                <p className="mt-1.5 text-2xl font-display font-bold text-[#0B192C] tabular-nums">
                  {favorites.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">
                  Recorded Downloads
                </p>
                <p className="mt-1.5 text-2xl font-display font-bold text-[#0B192C] tabular-nums">
                  {downloads.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Account Status</p>
                <p className="mt-1.5 text-2xl font-display font-bold text-cyan-700 capitalize">
                  {user?.status}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Favourite Apps Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-[#0B192C]">
                    Favourite Apps
                  </h2>
                  <Link
                    to="/user/favorites"
                    className="text-xs font-semibold text-cyan-700 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Manage all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {favorites.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {favorites.slice(0, 4).map((app) => (
                      <Link
                        key={app.id}
                        to={`/apps/${app.slug}`}
                        className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0B192C]">
                            {app.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {app.category} · v{app.version}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-4">
                    You haven&apos;t added any favourite applications yet.
                  </p>
                )}
              </div>

              {/* Recent Downloads Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-[#0B192C]">
                    Recent Downloads
                  </h2>
                  <Link
                    to="/user/download-history"
                    className="text-xs font-semibold text-cyan-700 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Full history</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {downloads.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {downloads.slice(0, 5).map((dl) => (
                      <div
                        key={dl.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Download className="w-4 h-4 text-cyan-700 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0B192C] truncate">
                              {dl.appName}
                            </p>
                            <p className="text-xs font-mono text-slate-500 tabular-nums">
                              v{dl.appVersion} ·{' '}
                              {new Date(dl.downloadedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        {dl.appSlug && (
                          <Link
                            to={`/apps/${dl.appSlug}`}
                            className="text-xs font-semibold text-cyan-700 hover:underline shrink-0"
                          >
                            View
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-4">
                    No APK downloads recorded on this account yet.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
