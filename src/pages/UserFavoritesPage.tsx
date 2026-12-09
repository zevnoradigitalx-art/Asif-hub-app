import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchUserFavorites } from '../services/apiClient';
import { AppRecord } from '../types/app';
import { AppCard } from '../components/AppCard';
import { SeoHead } from '../components/SeoHead';
import { UserPanelNav } from './UserDashboardPage';

export function UserFavoritesPage() {
  const { token, toggleFavorite } = useAuth();
  const [favorites, setFavorites] = useState<AppRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchUserFavorites(token)
      .then((list) => {
        if (active) setFavorites(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load favourites.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleRemove = async (appId: string) => {
    await toggleFavorite(appId);
    setFavorites((prev) => prev.filter((item) => item.id !== appId));
  };

  return (
    <>
      <SeoHead
        title="Favourite Apps | Asif AppHub"
        description="Manage your saved favourite Android applications on Asif AppHub."
        path="/user/favorites"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
          <div>
            <p className="text-xs font-semibold text-cyan-700">User Account</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#0B192C]">
              Favourite Applications
            </h1>
          </div>
          <UserPanelNav />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-10">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-700" />
            <span>Loading saved apps...</span>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
            {error}
          </div>
        ) : favorites.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-display font-semibold text-[#0B192C]">
              No favourite applications saved
            </p>
            <p className="text-sm text-slate-600">
              Browse the catalog and tap the heart icon or &ldquo;Add to Favourites&rdquo; on any app page.
            </p>
            <Link
              to="/apps"
              className="inline-block mt-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] rounded-lg"
            >
              Browse Applications
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {favorites.map((app) => (
              <div key={app.id} className="space-y-2">
                <AppCard app={app} />
                <button
                  type="button"
                  onClick={() => handleRemove(app.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-600 hover:text-red-700 bg-slate-50 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove from Favourites</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
