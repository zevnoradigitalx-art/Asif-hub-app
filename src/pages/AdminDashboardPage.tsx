import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AppWindow,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FolderKanban,
  Globe,
  KeyRound,
  Loader2,
  Plus,
  Rocket,
  Search,
  Shield,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteAdminApp,
  deleteAdminCategory,
  createAdminCategory,
  fetchAdminApps,
  fetchAdminCategories,
  fetchAdminSettings,
  fetchAdminStats,
  fetchAdminUserDownloads,
  fetchAdminUsers,
  isApkDownloadAvailable,
  issueAdminUserResetToken,
  toggleAdminAppPublish,
  updateAdminCategory,
  updateAdminSettings,
  updateAdminUserStatus,
} from '../services/apiClient';
import {
  AdminStats,
  AdminUserSummary,
  AppRecord,
  CategorySummary,
  DownloadRecord,
} from '../types/app';
import { AdminAppForm } from '../components/AdminAppForm';
import { AppPreviewModal } from '../components/AppPreviewModal';
import { SeoHead } from '../components/SeoHead';

export type AdminTab = 'overview' | 'publishing' | 'apps' | 'categories' | 'users';

interface AdminDashboardPageProps {
  initialTab?: AdminTab;
}

export function AdminDashboardPage({
  initialTab = 'overview',
}: AdminDashboardPageProps) {
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{
    text: string;
    appSlug?: string;
    published?: boolean;
  } | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);

  // Publishing & All Published Apps State
  const [editingApp, setEditingApp] = useState<AppRecord | null>(null);
  const [previewApp, setPreviewApp] = useState<AppRecord | null>(null);
  const [confirmDeleteApp, setConfirmDeleteApp] = useState<AppRecord | null>(null);
  const [appSearch, setAppSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<CategorySummary | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategorySummary | null>(null);
  const [reassignCatId, setReassignCatId] = useState('');

  // Production Domain & Settings State
  const [publicDomain, setPublicDomain] = useState('https://asifapphub.netlify.app');
  const [domainInput, setDomainInput] = useState('https://asifapphub.netlify.app');
  const [savingDomain, setSavingDomain] = useState(false);

  // User Inspection State
  const [selectedUserDownloads, setSelectedUserDownloads] = useState<{
    user: AdminUserSummary;
    downloads: DownloadRecord[];
  } | null>(null);
  const [issuedResetInfo, setIssuedResetInfo] = useState<{
    email: string;
    token: string;
    expiresAt: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setError('');
    if (tab === 'overview') navigate('/admin/dashboard');
    else if (tab === 'publishing') navigate('/admin/publishing');
    else if (tab === 'apps') navigate('/admin/apps');
  };

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [statsRes, appsRes, catsRes, usersRes, settingsRes] = await Promise.all([
        fetchAdminStats(token),
        fetchAdminApps(token),
        fetchAdminCategories(token),
        fetchAdminUsers(token),
        fetchAdminSettings(token),
      ]);
      setStats(statsRes);
      setApps(appsRes);
      setCategories(catsRes);
      setUsers(usersRes);
      if (settingsRes.publicDomain) {
        setPublicDomain(settingsRes.publicDomain);
        setDomainInput(settingsRes.publicDomain);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load admin data.',
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredApps = useMemo(() => {
    return apps.filter((a) => {
      if (statusFilter === 'published' && !a.published) return false;
      if (statusFilter === 'draft' && a.published) return false;
      if (appSearch.trim()) {
        const q = appSearch.trim().toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.packageId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [apps, statusFilter, appSearch]);

  const handleCopyText = async (key: string, value: string) => {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleTogglePublish = async (app: AppRecord) => {
    if (!token) return;
    setError('');
    try {
      await toggleAdminAppPublish(token, app.id, !app.published);
      setNotice({
        text: !app.published
          ? `${app.name} is now live at /apps/${app.slug}.`
          : `${app.name} has been unpublished and hidden from public view.`,
        appSlug: !app.published ? app.slug : undefined,
        published: !app.published,
      });
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to toggle publish state.',
      );
    }
  };

  const handleConfirmDeleteApp = async () => {
    if (!token || !confirmDeleteApp) return;
    setError('');
    try {
      const deletedName = confirmDeleteApp.name;
      await deleteAdminApp(token, confirmDeleteApp.id);
      if (editingApp?.id === confirmDeleteApp.id) {
        setEditingApp(null);
      }
      setConfirmDeleteApp(null);
      setNotice({ text: `${deletedName} was permanently deleted.` });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete app.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !catName.trim()) return;
    setError('');
    try {
      if (editingCat) {
        await updateAdminCategory(token, editingCat.id, {
          name: catName.trim(),
          description: catDesc.trim(),
        });
      } else {
        await createAdminCategory(token, {
          name: catName.trim(),
          description: catDesc.trim(),
        });
      }
      setCatName('');
      setCatDesc('');
      setEditingCat(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Category save failed.');
    }
  };

  const handleDeleteCategory = async () => {
    if (!token || !deleteCatTarget) return;
    setError('');
    try {
      await deleteAdminCategory(
        token,
        deleteCatTarget.id,
        deleteCatTarget.appCount > 0 ? reassignCatId : undefined,
      );
      setDeleteCatTarget(null);
      setReassignCatId('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  const handleToggleUserStatus = async (u: AdminUserSummary) => {
    if (!token) return;
    setError('');
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      await updateAdminUserStatus(token, u.id, nextStatus);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status.');
    }
  };

  const handleInspectUserDownloads = async (u: AdminUserSummary) => {
    if (!token) return;
    try {
      const downloads = await fetchAdminUserDownloads(token, u.id);
      setSelectedUserDownloads({ user: u, downloads });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user downloads.');
    }
  };

  const handleIssueResetToken = async (u: AdminUserSummary) => {
    if (!token) return;
    try {
      const res = await issueAdminUserResetToken(token, u.id);
      setIssuedResetInfo({
        email: u.email,
        token: res.token,
        expiresAt: res.expiresAt,
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue reset token.');
    }
  };

  const handleSavePublicDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSavingDomain(true);
    try {
      const updated = await updateAdminSettings(token, {
        publicDomain: domainInput.trim(),
      });
      if (updated.publicDomain) {
        setPublicDomain(updated.publicDomain);
        setDomainInput(updated.publicDomain);
      }
      setNotice({
        text: `Public website domain updated to ${updated.publicDomain}. All app URLs and sitemap.xml now use this domain.`,
      });
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update public domain.',
      );
    } finally {
      setSavingDomain(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Admin Dashboard | Asif AppHub"
        description="Manage applications, app publishing, categories, APK download links, and user accounts."
        path="/admin/dashboard"
      />

      {/* Admin Header & Menu */}
      <section className="bg-[#0B192C] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-800 text-cyan-400 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-cyan-400">
                  Signed in as {user?.email}
                </p>
                <h1 className="text-2xl font-display font-bold">
                  Asif AppHub Admin Panel
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingApp(null);
                setNotice(null);
                switchTab('publishing');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B192C] bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Publish New App</span>
            </button>
          </div>

          <nav aria-label="Admin sections" className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'publishing', label: 'Apps Publishing', icon: Rocket },
              {
                id: 'apps',
                label: `All Published Apps (${apps.length})`,
                icon: AppWindow,
              },
              {
                id: 'categories',
                label: `Categories (${categories.length})`,
                icon: FolderKanban,
              },
              { id: 'users', label: `Users (${users.length})`, icon: Users },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === 'publishing' && activeTab !== 'publishing') {
                      setEditingApp(null);
                    }
                    switchTab(tab.id as AdminTab);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#0B192C]'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {notice && (
          <div
            role="status"
            className="p-4 rounded-xl bg-cyan-50 border border-cyan-200 text-sm text-cyan-950 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
              <span>{notice.text}</span>
            </div>
            <div className="flex items-center gap-3">
              {notice.published && notice.appSlug && (
                <Link
                  to={`/apps/${notice.appSlug}`}
                  className="text-xs font-semibold text-cyan-800 underline"
                >
                  View Live Page &rarr;
                </Link>
              )}
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs text-slate-600 hover:text-[#0B192C] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {loading && !stats ? (
          <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-cyan-700" />
            <span>Loading database metrics...</span>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && stats && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Total Applications</p>
                    <p className="mt-1 text-2xl font-display font-bold text-[#0B192C] tabular-nums">
                      {stats.totalApps}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Published</p>
                    <p className="mt-1 text-2xl font-display font-bold text-cyan-700 tabular-nums">
                      {stats.publishedApps}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Drafts / Unpublished</p>
                    <p className="mt-1 text-2xl font-display font-bold text-slate-700 tabular-nums">
                      {stats.unpublishedApps}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Registered Users</p>
                    <p className="mt-1 text-2xl font-display font-bold text-[#0B192C] tabular-nums">
                      {stats.registeredUsers}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Total Downloads</p>
                    <p className="mt-1 text-2xl font-display font-bold text-[#0B192C] tabular-nums">
                      {stats.totalDownloads}
                    </p>
                  </div>
                </div>

                {/* Downloads Per App & Recent APK Downloads */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="text-base font-display font-bold text-[#0B192C]">
                        Downloads by Application
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchTab('apps')}
                        className="text-xs font-semibold text-cyan-700 hover:text-cyan-900 cursor-pointer"
                      >
                        All Published Apps
                      </button>
                    </div>
                    {apps.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500">
                        No applications created yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {apps.map((app) => (
                          <div
                            key={app.id}
                            className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0B192C] truncate">
                                {app.name}
                              </p>
                              <p className="text-xs text-slate-500 font-mono">
                                v{app.version} · {app.published ? 'Published' : 'Draft'}
                              </p>
                            </div>
                            <span className="font-mono text-sm font-bold text-[#0B192C] tabular-nums shrink-0">
                              {app.downloadCount ?? 0}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200">
                      <h2 className="text-base font-display font-bold text-[#0B192C]">
                        Recent APK Downloads
                      </h2>
                    </div>
                    {!stats.recentDownloads || stats.recentDownloads.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500">
                        No APK downloads recorded yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                        {stats.recentDownloads.map((dl) => (
                          <div
                            key={dl.id}
                            className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0B192C] truncate">
                                {dl.appName}{' '}
                                <span className="font-mono font-normal text-slate-500">
                                  v{dl.appVersion}
                                </span>
                              </p>
                              <p className="text-slate-500 truncate">
                                {dl.userEmail ? `${dl.userName} (${dl.userEmail})` : 'Guest visitor'}
                              </p>
                            </div>
                            <span className="font-mono text-slate-500 tabular-nums shrink-0">
                              {new Date(dl.downloadedAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Production Domain & SEO Sitemap Settings */}
                <form
                  onSubmit={handleSavePublicDomain}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
                >
                  <div className="flex-1 space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700">
                      <Globe className="w-4 h-4" aria-hidden="true" />
                      <span>Production Website Domain (App URL &amp; SEO Canonical Base)</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Every published application URL uses this base domain (e.g.{' '}
                      <code className="font-mono">{publicDomain}/apps/eyecare</code>) instead of temporary preview domains.
                    </p>
                    <input
                      type="url"
                      required
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.target.value)}
                      placeholder="https://asifapphub.netlify.app"
                      className="w-full max-w-xl h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <a
                      href="/sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Sitemap XML</span>
                    </a>
                    <button
                      type="submit"
                      disabled={savingDomain}
                      className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {savingDomain ? 'Saving Domain...' : 'Save Production Domain'}
                    </button>
                  </div>
                </form>

                {/* Recent Activity Log */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200">
                    <h2 className="text-base font-display font-bold text-[#0B192C]">
                      Recent Activity Logs
                    </h2>
                  </div>
                  {stats.recentActivity.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No administrative activity recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">Action</th>
                            <th className="py-3 px-4">Details</th>
                            <th className="py-3 px-4">Admin</th>
                            <th className="py-3 px-4">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {stats.recentActivity.map((log) => (
                            <tr key={log.id}>
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0B192C]">
                                {log.action}
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {log.details}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-500">
                                {log.adminEmail}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                                {new Date(log.createdAt).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* APPS PUBLISHING STUDIO TAB */}
            {activeTab === 'publishing' && (
              <AdminAppForm
                token={token!}
                categories={categories}
                initialApp={editingApp}
                publicDomain={publicDomain}
                onSaved={async (savedApp, action) => {
                  setEditingApp(null);
                  const messages: Record<typeof action, string> = {
                    draft: `${savedApp.name} saved as an unpublished draft.`,
                    published: `${savedApp.name} is now published live at /apps/${savedApp.slug}.`,
                    updated: `${savedApp.name} (v${savedApp.version}) updated live at /apps/${savedApp.slug}.`,
                    unpublished: `${savedApp.name} was unpublished.`,
                  };
                  setNotice({
                    text: messages[action],
                    appSlug: savedApp.slug,
                    published: savedApp.published,
                  });
                  await loadAll();
                  switchTab('apps');
                }}
                onDeleted={async () => {
                  setEditingApp(null);
                  setNotice({ text: 'Application deleted permanently.' });
                  await loadAll();
                  switchTab('apps');
                }}
                onCancel={() => {
                  setEditingApp(null);
                  switchTab('apps');
                }}
              />
            )}

            {/* ALL PUBLISHED APPS TAB */}
            {activeTab === 'apps' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-display font-bold text-[#0B192C]">
                      All Published Apps &amp; Drafts
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Manage live URLs, APK download links, publishing visibility, previews, and updates.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type="search"
                        value={appSearch}
                        onChange={(e) => setAppSearch(e.target.value)}
                        placeholder="Filter apps..."
                        className="h-9 pl-8 pr-3 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                      {(['all', 'published', 'draft'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setStatusFilter(status)}
                          className={`px-2.5 py-1 rounded-md font-medium capitalize cursor-pointer ${
                            statusFilter === status
                              ? 'bg-white text-[#0B192C] shadow-xs'
                              : 'text-slate-600 hover:text-[#0B192C]'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingApp(null);
                        switchTab('publishing');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Publish New App</span>
                    </button>
                  </div>
                </div>

                {filteredApps.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No matching applications found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                          <th className="py-3.5 px-4">Application</th>
                          <th className="py-3.5 px-4">Version</th>
                          <th className="py-3.5 px-4">Category</th>
                          <th className="py-3.5 px-4">Generated URL</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">APK Link</th>
                          <th className="py-3.5 px-4">Last Updated</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredApps.map((app) => {
                          const hasApk = isApkDownloadAvailable(app);
                          const appPath = `/apps/${app.slug}`;
                          const fullAppUrl =
                            app.generatedAppUrl && app.generatedAppUrl.startsWith('http')
                              ? app.generatedAppUrl
                              : `${publicDomain}${appPath}`;

                          return (
                            <tr key={app.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {app.logo ? (
                                      <img
                                        src={app.logo}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <Smartphone className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div>
                                    <p className="font-semibold text-[#0B192C]">
                                      {app.name}
                                    </p>
                                    <p className="text-xs font-mono text-slate-500 tabular-nums">
                                      {app.downloadCount ?? 0} downloads
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                                v{app.version}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-slate-600">
                                {app.category}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5">
                                  <code className="text-xs font-mono text-[#0B192C]">
                                    {appPath}
                                  </code>
                                  <button
                                    type="button"
                                    title="Copy App URL"
                                    onClick={() => handleCopyText(`url-${app.id}`, fullAppUrl)}
                                    className="p-1 text-slate-500 hover:text-cyan-700 rounded cursor-pointer"
                                  >
                                    {copiedId === `url-${app.id}` ? (
                                      <Check className="w-3.5 h-3.5 text-cyan-700" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePublish(app)}
                                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                                    app.published
                                      ? 'bg-cyan-50 text-cyan-800 border border-cyan-200'
                                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}
                                >
                                  {app.published ? 'Published' : 'Draft'}
                                </button>
                              </td>
                              <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {hasApk ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 font-medium text-cyan-800">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Ready</span>
                                      </span>
                                      <button
                                        type="button"
                                        title="Copy Direct APK URL"
                                        onClick={() =>
                                          handleCopyText(`apk-${app.id}`, app.apkDownloadUrl)
                                        }
                                        className="p-1 text-slate-500 hover:text-cyan-700 rounded cursor-pointer"
                                      >
                                        {copiedId === `apk-${app.id}` ? (
                                          <Check className="w-3.5 h-3.5 text-cyan-700" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-amber-700 font-medium">
                                      Not Set
                                    </span>
                                  )}
                                  {app.githubReleaseUrl && (
                                    <a
                                      href={app.githubReleaseUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open GitHub Release Reference"
                                      className="text-slate-400 hover:text-[#0B192C]"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                {new Date(app.updatedAt).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {app.published && (
                                    <Link
                                      to={appPath}
                                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#0B192C] border border-slate-200 rounded-md whitespace-nowrap"
                                    >
                                      View
                                    </Link>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setPreviewApp(app)}
                                    title="Preview Application"
                                    className="p-1.5 text-slate-600 hover:text-[#0B192C] border border-slate-200 rounded-md cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingApp(app);
                                      switchTab('publishing');
                                    }}
                                    title={`Edit ${app.name}`}
                                    className="p-1.5 text-slate-600 hover:text-[#0B192C] border border-slate-200 rounded-md cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteApp(app)}
                                    title={`Delete ${app.name}`}
                                    className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-md cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* CATEGORIES TAB */}
            {activeTab === 'categories' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form
                  onSubmit={handleSaveCategory}
                  className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-base font-display font-bold text-[#0B192C]">
                    {editingCat ? `Edit "${editingCat.name}"` : 'Add Category'}
                  </h2>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                      Category Name
                    </label>
                    <input
                      type="text"
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="e.g., Developer Tools"
                      className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      placeholder="Brief description of apps in this category"
                      className="w-full p-3 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] rounded-lg cursor-pointer"
                    >
                      {editingCat ? 'Update Category' : 'Add Category'}
                    </button>
                    {editingCat && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(null);
                          setCatName('');
                          setCatDesc('');
                        }}
                        className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Apps</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {categories.map((cat) => (
                        <tr key={cat.id}>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#0B192C]">
                              {cat.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {cat.description}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                            {cat.appCount}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCat(cat);
                                  setCatName(cat.name);
                                  setCatDesc(cat.description);
                                }}
                                className="p-1.5 text-slate-600 hover:text-[#0B192C] border border-slate-200 rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteCatTarget(cat);
                                  const alt = categories.find(
                                    (c) => c.id !== cat.id,
                                  );
                                  setReassignCatId(alt?.id || '');
                                }}
                                className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* USERS TAB */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                {issuedResetInfo && (
                  <div className="p-4 bg-cyan-50 border border-cyan-200 rounded-xl text-xs sm:text-sm text-cyan-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        One-Time Reset Token for {issuedResetInfo.email}
                      </p>
                      <p className="mt-1 font-mono break-all">
                        {issuedResetInfo.token}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIssuedResetInfo(null)}
                      className="text-xs font-semibold underline shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                          <th className="py-3.5 px-4">User</th>
                          <th className="py-3.5 px-4">Role</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Joined</th>
                          <th className="py-3.5 px-4">Favourites</th>
                          <th className="py-3.5 px-4">Downloads</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#0B192C]">
                                {u.name}
                              </p>
                              <p className="text-xs text-slate-500">{u.email}</p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs capitalize">
                              {u.role}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  u.status === 'active'
                                    ? 'text-cyan-800'
                                    : 'text-red-700'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                              {u.favoriteCount}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                              {u.downloadCount}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleInspectUserDownloads(u)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:border-slate-300 cursor-pointer"
                                >
                                  Downloads
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleIssueResetToken(u)}
                                  title="Issue one-time password reset token"
                                  className="p-1.5 text-slate-600 border border-slate-200 rounded-md hover:text-[#0B192C] cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                                {u.id !== user?.id && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserStatus(u)}
                                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                                      u.status === 'active'
                                        ? 'text-red-700 border border-red-200 hover:bg-red-50'
                                        : 'text-cyan-800 border border-cyan-200 hover:bg-cyan-50'
                                    }`}
                                  >
                                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Preview Modal */}
      {previewApp && (
        <AppPreviewModal
          app={previewApp}
          onClose={() => setPreviewApp(null)}
        />
      )}

      {/* Delete App Confirmation Dialog */}
      {confirmDeleteApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-display font-bold text-[#0B192C]">
              Delete {confirmDeleteApp.name}?
            </h3>
            <p className="text-sm text-slate-600">
              This will permanently remove <strong>{confirmDeleteApp.name}</strong> and its version records from the database. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteApp(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteApp}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation & Reassignment Dialog */}
      {deleteCatTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-display font-bold text-[#0B192C]">
              Delete Category &ldquo;{deleteCatTarget.name}&rdquo;?
            </h3>
            {deleteCatTarget.appCount > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  {deleteCatTarget.appCount} application(s) belong to this category. Choose another category to reassign them before deleting:
                </p>
                <select
                  value={reassignCatId}
                  onChange={(e) => setReassignCatId(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {categories
                    .filter((c) => c.id !== deleteCatTarget.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                No applications are assigned to this category.
              </p>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCatTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteCatTarget.appCount > 0 && !reassignCatId}
                onClick={handleDeleteCategory}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Download History Modal */}
      {selectedUserDownloads && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-[#0B192C]">
                Downloads: {selectedUserDownloads.user.name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUserDownloads(null)}
                className="text-xs font-semibold text-slate-500 hover:text-[#0B192C] cursor-pointer"
              >
                Close
              </button>
            </div>
            {selectedUserDownloads.downloads.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No downloads recorded for this user.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {selectedUserDownloads.downloads.map((d) => (
                  <div key={d.id} className="py-2.5 flex justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#0B192C]">{d.appName}</p>
                      <p className="font-mono text-slate-500">v{d.appVersion}</p>
                    </div>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {new Date(d.downloadedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
