import {
  AdminStats,
  AdminUserSummary,
  AppRecord,
  AppSortOption,
  AuthUser,
  CategorySummary,
  DownloadRecord,
  GitHubReleaseResolution,
  PaginatedAppsResult,
} from '../types/app';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data && typeof data.error === 'string' && data.error) ||
        `Request failed (${response.status})`,
    );
  }

  return data as T;
}

export function isApkDownloadAvailable(app: Pick<AppRecord, 'apkDownloadUrl'>): boolean {
  const raw = (app.apkDownloadUrl || '').trim();
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    if (
      (host === 'github.com' || host === 'www.github.com') &&
      /\/releases\/(tag|latest)\b/i.test(parsed.pathname)
    ) {
      return false;
    }
    return pathname.endsWith('.apk');
  } catch {
    return false;
  }
}

// =========================================================================
// PUBLIC API
// =========================================================================

export async function fetchPublicConfig(): Promise<{ publicDomain: string }> {
  return apiRequest<{ publicDomain: string }>('/api/config/public');
}

export async function fetchPublicApps(params: {
  q?: string;
  category?: string;
  sort?: AppSortOption;
  featured?: boolean;
  page?: number;
  pageSize?: number;
} = {}): Promise<PaginatedAppsResult> {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.category && params.category !== 'all') {
    search.set('category', params.category);
  }
  if (params.sort) search.set('sort', params.sort);
  if (params.featured) search.set('featured', 'true');
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));

  const qs = search.toString();
  return apiRequest<PaginatedAppsResult>(`/api/apps${qs ? `?${qs}` : ''}`);
}

export async function fetchPublicAppBySlug(
  slug: string,
): Promise<{ app?: AppRecord; redirectToSlug?: string }> {
  return apiRequest<{ app?: AppRecord; redirectToSlug?: string }>(
    `/api/apps/${encodeURIComponent(slug)}`,
  );
}

export async function fetchActiveCategories(): Promise<CategorySummary[]> {
  const res = await apiRequest<{ categories: CategorySummary[] }>('/api/categories');
  return res.categories;
}

export async function recordAndResolveDownload(
  appId: string,
  token?: string | null,
): Promise<{
  downloadUrl: string;
  appName: string;
  appVersion: string;
  recordedAt: string;
}> {
  return apiRequest(
    `/api/apps/${encodeURIComponent(appId)}/download`,
    { method: 'POST' },
    token,
  );
}

// =========================================================================
// USER AUTH & ACCOUNT API
// =========================================================================

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function exchangeFirebaseSession(payload: {
  idToken: string;
  name?: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/auth/firebase-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function confirmPasswordReset(payload: {
  token: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ message: string }> {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const res = await apiRequest<{ user: AuthUser }>('/api/auth/me', {}, token);
  return res.user;
}

export async function updateUserProfile(
  token: string,
  payload: { name: string; currentPassword?: string; newPassword?: string },
): Promise<AuthUser> {
  const res = await apiRequest<{ user: AuthUser }>(
    '/api/user/profile',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
  return res.user;
}

export async function fetchUserFavorites(
  token: string,
): Promise<Array<AppRecord & { favoritedAt: string }>> {
  const res = await apiRequest<{
    favorites: Array<AppRecord & { favoritedAt: string }>;
  }>('/api/user/favorites', {}, token);
  return res.favorites;
}

export async function addFavoriteApp(token: string, appId: string): Promise<void> {
  await apiRequest(
    `/api/user/favorites/${encodeURIComponent(appId)}`,
    { method: 'POST' },
    token,
  );
}

export async function removeFavoriteApp(token: string, appId: string): Promise<void> {
  await apiRequest(
    `/api/user/favorites/${encodeURIComponent(appId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function fetchUserDownloads(token: string): Promise<DownloadRecord[]> {
  const res = await apiRequest<{ downloads: DownloadRecord[] }>(
    '/api/user/downloads',
    {},
    token,
  );
  return res.downloads;
}

// =========================================================================
// ADMIN API
// =========================================================================

export async function fetchAdminBootstrapStatus(): Promise<{
  adminBootstrapRequired: boolean;
  envPasscodeConfigured: boolean;
}> {
  return apiRequest('/api/admin/bootstrap-status');
}

export async function bootstrapFirstAdmin(payload: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/admin/bootstrap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminStats(token: string): Promise<AdminStats> {
  return apiRequest('/api/admin/stats', {}, token);
}

export async function resolveGitHubRelease(
  token: string,
  releaseUrl: string,
): Promise<GitHubReleaseResolution> {
  return apiRequest<GitHubReleaseResolution>(
    '/api/admin/resolve-github-release',
    { method: 'POST', body: JSON.stringify({ releaseUrl }) },
    token,
  );
}

export async function fetchAdminSettings(
  token: string,
): Promise<Record<string, string>> {
  const res = await apiRequest<{ settings: Record<string, string> }>(
    '/api/admin/settings',
    {},
    token,
  );
  return res.settings;
}

export async function updateAdminSettings(
  token: string,
  payload: { siteName?: string; tagline?: string; publicDomain?: string },
): Promise<Record<string, string>> {
  const res = await apiRequest<{ settings: Record<string, string> }>(
    '/api/admin/settings',
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
  return res.settings;
}

export async function fetchAdminApps(token: string): Promise<AppRecord[]> {
  const res = await apiRequest<{ apps: AppRecord[] }>('/api/admin/apps', {}, token);
  return res.apps;
}

export async function checkAdminSlugAvailability(
  token: string,
  slug: string,
  excludeId?: string,
): Promise<{
  slug: string;
  available: boolean;
  reason: string;
  suggestedSlug: string;
}> {
  const qs = new URLSearchParams({ slug });
  if (excludeId) qs.set('excludeId', excludeId);
  return apiRequest(`/api/admin/apps/check-slug?${qs.toString()}`, {}, token);
}

export async function createAdminApp(
  token: string,
  payload: Record<string, unknown>,
): Promise<AppRecord> {
  const res = await apiRequest<{ app: AppRecord }>(
    '/api/admin/apps',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return res.app;
}

export async function updateAdminApp(
  token: string,
  id: string,
  payload: Record<string, unknown>,
): Promise<AppRecord> {
  const res = await apiRequest<{ app: AppRecord }>(
    `/api/admin/apps/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
  return res.app;
}

export async function toggleAdminAppPublish(
  token: string,
  id: string,
  published: boolean,
): Promise<void> {
  await apiRequest(
    `/api/admin/apps/${encodeURIComponent(id)}/publish`,
    { method: 'PATCH', body: JSON.stringify({ published }) },
    token,
  );
}

export async function deleteAdminApp(token: string, id: string): Promise<void> {
  await apiRequest(
    `/api/admin/apps/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function uploadAdminImage(
  token: string,
  file: File,
): Promise<string> {
  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const res = await apiRequest<{ url: string }>(
    '/api/admin/upload',
    {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        dataBase64,
      }),
    },
    token,
  );
  return res.url;
}

export async function fetchAdminCategories(
  token: string,
): Promise<CategorySummary[]> {
  const res = await apiRequest<{ categories: CategorySummary[] }>(
    '/api/admin/categories',
    {},
    token,
  );
  return res.categories;
}

export async function createAdminCategory(
  token: string,
  payload: { name: string; description: string },
): Promise<CategorySummary> {
  const res = await apiRequest<{ category: CategorySummary }>(
    '/api/admin/categories',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return res.category;
}

export async function updateAdminCategory(
  token: string,
  id: string,
  payload: { name: string; description: string },
): Promise<CategorySummary> {
  const res = await apiRequest<{ category: CategorySummary }>(
    `/api/admin/categories/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
  return res.category;
}

export async function deleteAdminCategory(
  token: string,
  id: string,
  reassignTo?: string,
): Promise<void> {
  const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
  await apiRequest(
    `/api/admin/categories/${encodeURIComponent(id)}${qs}`,
    { method: 'DELETE' },
    token,
  );
}

export async function fetchAdminUsers(token: string): Promise<AdminUserSummary[]> {
  const res = await apiRequest<{ users: AdminUserSummary[] }>(
    '/api/admin/users',
    {},
    token,
  );
  return res.users;
}

export async function updateAdminUserStatus(
  token: string,
  userId: string,
  status: 'active' | 'suspended',
): Promise<void> {
  await apiRequest(
    `/api/admin/users/${encodeURIComponent(userId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token,
  );
}

export async function fetchAdminUserDownloads(
  token: string,
  userId: string,
): Promise<DownloadRecord[]> {
  const res = await apiRequest<{ downloads: DownloadRecord[] }>(
    `/api/admin/users/${encodeURIComponent(userId)}/downloads`,
    {},
    token,
  );
  return res.downloads;
}

export async function issueAdminUserResetToken(
  token: string,
  userId: string,
): Promise<{ token: string; expiresAt: string }> {
  return apiRequest(
    `/api/admin/users/${encodeURIComponent(userId)}/reset-token`,
    { method: 'POST' },
    token,
  );
}
