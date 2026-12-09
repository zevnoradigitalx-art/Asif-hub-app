import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchUserDownloads } from '../services/apiClient';
import { DownloadRecord } from '../types/app';
import { SeoHead } from '../components/SeoHead';
import { UserPanelNav } from './UserDashboardPage';

export function UserDownloadHistoryPage() {
  const { token } = useAuth();
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchUserDownloads(token)
      .then((list) => {
        if (active) setDownloads(list);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load download history.',
          );
        }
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
        title="Download History | Asif AppHub"
        description="Review your recorded Android APK downloads on Asif AppHub."
        path="/user/download-history"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
          <div>
            <p className="text-xs font-semibold text-cyan-700">User Account</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#0B192C]">
              Download History
            </h1>
          </div>
          <UserPanelNav />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-10">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-700" />
            <span>Loading download history...</span>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
            {error}
          </div>
        ) : downloads.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-display font-semibold text-[#0B192C]">
              No APK downloads recorded yet
            </p>
            <p className="text-sm text-slate-600">
              Download history is recorded automatically whenever you start an APK download while signed in.
            </p>
            <Link
              to="/apps"
              className="inline-block mt-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] rounded-lg"
            >
              Explore Applications
            </Link>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4">Application Name</th>
                    <th className="py-3.5 px-4">Version</th>
                    <th className="py-3.5 px-4">Application ID</th>
                    <th className="py-3.5 px-4">Download Date</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {downloads.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-medium text-[#0B192C]">
                        {rec.appName}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        v{rec.appVersion}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                        {rec.appId}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {new Date(rec.downloadedAt).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {rec.appSlug ? (
                          <Link
                            to={`/apps/${rec.appSlug}`}
                            className="text-xs font-semibold text-cyan-700 hover:underline"
                          >
                            Open App
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">Archived</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
