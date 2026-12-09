export type UserRole = 'admin' | 'user';
export type UserStatus = 'active' | 'suspended';
export type AppSortOption = 'latest' | 'name-asc' | 'name-desc';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface AppReleaseNote {
  version: string;
  date: string;
  notes: string[];
}

export interface AppFaqItem {
  question: string;
  answer: string;
}

export interface AppScreenshot {
  src: string;
  alt: string;
  caption?: string;
}

export interface AppRecord {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  logo: string;
  screenshots: AppScreenshot[];
  categoryId: string;
  category: string;
  categorySlug?: string;
  version: string;
  apkSize: string;
  packageId: string;
  minimumAndroidVersion: string;
  compatibility: string;
  apkDownloadUrl: string;
  githubReleaseUrl?: string; // Admin-only reference; never sent on public API routes
  generatedAppUrl: string;
  platform: string;
  downloadButtonText: string;
  installationInstructions: string[];
  features: string[];
  whatsNew: AppReleaseNote[];
  privacyUrl: string;
  privacySummary?: string;
  faq?: AppFaqItem[];
  published: boolean;
  featured: boolean;
  releaseDate: string;
  createdAt?: string;
  updatedAt: string;
  downloadCount?: number;
}

export interface GitHubApkAsset {
  name: string;
  sizeBytes: number;
  sizeFormatted: string;
  browserDownloadUrl: string;
  contentType: string;
}

export interface GitHubReleaseResolution {
  releaseUrl: string;
  owner: string;
  repo: string;
  tag: string;
  releaseName: string;
  apkAssets: GitHubApkAsset[];
  selectedAsset: GitHubApkAsset;
  multipleAssets: boolean;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  appCount: number;
}

export interface PaginatedAppsResult {
  items: AppRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

export interface DownloadRecord {
  id: string;
  appId: string;
  appName: string;
  appVersion: string;
  appSlug?: string | null;
  downloadedAt: string;
}

export interface AdminActivityLog {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface AdminRecentDownload {
  id: string;
  appId: string;
  appName: string;
  appVersion: string;
  userEmail: string | null;
  userName: string | null;
  downloadedAt: string;
}

export interface AdminStats {
  totalApps: number;
  publishedApps: number;
  unpublishedApps: number;
  registeredUsers: number;
  totalDownloads: number;
  recentActivity: AdminActivityLog[];
  recentDownloads?: AdminRecentDownload[];
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  downloadCount: number;
  favoriteCount: number;
}
