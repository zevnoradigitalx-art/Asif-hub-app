import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ensureDbReady, type DbClient, type DbRow } from './db.ts';
import {
  createRateLimiter,
  hashPassword,
  hashResetToken,
  isSafeMediaUrl,
  isValidEmail,
  isValidSlug,
  parseGitHubReleaseUrl,
  signAuthToken,
  slugify,
  timingSafeStringEqual,
  validateDirectApkUrl,
  verifyAuthToken,
  verifyPassword,
} from './security.ts';
import { verifyFirebaseIdToken } from './firebaseToken.ts';

interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  status: 'active' | 'suspended';
  createdAt: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_PRODUCTION_DOMAIN = 'https://asifapphub.netlify.app';

function normalizeDomainOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    const host = parsed.hostname.toLowerCase();
    // Never bake ephemeral AI Studio dev/preview hosts or Netlify deploy previews into permanent app URLs
    if (host.startsWith('ais-dev-') || host.startsWith('ais-pre-') || host.includes('deploy-preview-')) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export async function resolveProductionDomain(db: DbClient): Promise<string> {
  const envPublic = normalizeDomainOrigin(process.env.PUBLIC_SITE_URL ?? '');
  if (envPublic) return envPublic;

  const setting = await db.get<DbRow>(
    `SELECT value FROM website_settings WHERE key = 'publicDomain'`,
  );
  const storedDomain = normalizeDomainOrigin(String(setting?.value ?? ''));
  if (storedDomain) return storedDomain;

  const netlifyUrl = normalizeDomainOrigin(process.env.URL ?? '');
  if (netlifyUrl) return netlifyUrl;

  return DEFAULT_PRODUCTION_DOMAIN;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown size';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return escapeHtmlAttr(value);
}

function safeJsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function mapAppRow(row: DbRow, includeAdminFields: boolean, publicDomain?: string) {
  const slug = String(row.slug);
  const storedGenerated = String(row.generated_app_url ?? '').trim();
  const generatedAppUrl =
    storedGenerated || (publicDomain ? `${publicDomain}/apps/${slug}` : `/apps/${slug}`);

  const base = {
    id: String(row.id),
    slug,
    name: String(row.name),
    shortDescription: String(row.short_description),
    fullDescription: String(row.full_description),
    logo: String(row.logo ?? ''),
    screenshots: parseJsonSafe<Array<{ src: string; alt: string; caption?: string }>>(row.screenshots_json, []),
    categoryId: String(row.category_id),
    category: String(row.category_name ?? 'Uncategorized'),
    version: String(row.version),
    apkSize: String(row.apk_size),
    packageId: String(row.package_id),
    minimumAndroidVersion: String(row.minimum_android_version ?? ''),
    compatibility: String(row.compatibility ?? ''),
    apkDownloadUrl: String(row.apk_download_url ?? ''),
    generatedAppUrl,
    platform: String(row.platform ?? 'Android') || 'Android',
    downloadButtonText: String(row.download_button_text ?? 'Download APK') || 'Download APK',
    installationInstructions: parseJsonSafe<string[]>(row.installation_instructions_json, []),
    features: parseJsonSafe<string[]>(row.features_json, []),
    whatsNew: parseJsonSafe<Array<{ version: string; date: string; notes: string[] }>>(row.whats_new_json, []),
    privacyUrl: String(row.privacy_url ?? '/privacy'),
    privacySummary: String(row.privacy_summary ?? ''),
    faq: parseJsonSafe<Array<{ question: string; answer: string }>>(row.faq_json, []),
    published: Number(row.published) === 1,
    featured: Number(row.featured) === 1,
    releaseDate: String(row.release_date),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };

  if (includeAdminFields) {
    return {
      ...base,
      githubReleaseUrl: String(row.github_release_url ?? ''),
    };
  }
  return base;
}

export async function renderAppPageHtml(options: {
  templateHtml: string;
  slug: string;
  requestOrigin?: string;
}): Promise<{ status: number; redirectTo?: string; html?: string }> {
  const db = await ensureDbReady();
  const cleanSlug = String(options.slug || '').trim().toLowerCase();
  const domain = await resolveProductionDomain(db);

  const row = await db.get<DbRow>(
    `SELECT a.*, c.name AS category_name
     FROM applications a
     JOIN categories c ON a.category_id = c.id
     WHERE LOWER(a.slug) = ? AND a.published = 1`,
    [cleanSlug],
  );

  if (!row) {
    const redirectRow = await db.get<DbRow>(
      `SELECT a.slug
       FROM app_slug_redirects r
       JOIN applications a ON r.app_id = a.id
       WHERE LOWER(r.old_slug) = ? AND a.published = 1`,
      [cleanSlug],
    );
    if (redirectRow) {
      return {
        status: 301,
        redirectTo: `/apps/${String(redirectRow.slug)}`,
      };
    }

    let html = options.templateHtml.replace(
      /<title>[\s\S]*?<\/title>/i,
      '<title>Application Not Found | Asif AppHub</title>',
    );
    html = html.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      '<meta name="description" content="The requested Android application page was not found on Asif AppHub." />',
    );
    html = html.replace(
      '</head>',
      '    <meta name="robots" content="noindex, nofollow" />\n  </head>',
    );
    return { status: 404, html };
  }

  const app = mapAppRow(row, false, domain);
  const canonicalUrl = app.generatedAppUrl.startsWith('http')
    ? app.generatedAppUrl
    : `${domain}/apps/${app.slug}`;
  const baseOrigin = (() => {
    try {
      return new URL(canonicalUrl).origin;
    } catch {
      return options.requestOrigin || domain;
    }
  })();

  const pickImageUrl = (candidate: string): string => {
    const trimmed = candidate.trim();
    if (!trimmed || trimmed.startsWith('data:')) return '';
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
    if (trimmed.startsWith('/')) return `${baseOrigin}${trimmed}`;
    return '';
  };

  const ogImage =
    pickImageUrl(app.logo) ||
    pickImageUrl(app.screenshots[0]?.src ?? '') ||
    `${baseOrigin}/apple-touch-icon.png`;

  const pageTitle = `${app.name} v${app.version} APK – Asif AppHub`;
  const pageDescription = `${app.shortDescription} Package ID: ${app.packageId}. APK Size: ${app.apkSize}.`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    operatingSystem: 'Android',
    applicationCategory: app.category,
    softwareVersion: app.version,
    fileSize: app.apkSize,
    description: app.fullDescription || app.shortDescription,
    url: canonicalUrl,
    image: ogImage,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  let html = options.templateHtml;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlAttr(pageTitle)}</title>`,
  );
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(pageDescription)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(pageTitle)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(pageDescription)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/?>/i,
    `<meta name="twitter:title" content="${escapeHtmlAttr(pageTitle)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/?>/i,
    `<meta name="twitter:description" content="${escapeHtmlAttr(pageDescription)}" />`,
  );
  // Remove static default WebSite JSON-LD so app page exposes dedicated SoftwareApplication schema
  html = html.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    '',
  );

  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`,
    `<script id="dynamic-jsonld" type="application/ld+json">${safeJsonLdString(jsonLd)}</script>`,
  ].join('\n    ');

  html = html.replace('</head>', `    ${extraHeadTags}\n  </head>`);
  return { status: 200, html };
}

async function resolveBearerUser(
  db: DbClient,
  req: Request,
): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) return null;

  const user = await db.get<DbRow>(
    `SELECT id, name, email, role, status, created_at FROM users WHERE id = ?`,
    [payload.uid],
  );
  if (!user) return null;

  return {
    id: String(user.id),
    name: String(user.name),
    email: String(user.email),
    role: user.role === 'admin' ? 'admin' : 'user',
    status: user.status === 'suspended' ? 'suspended' : 'active',
    createdAt: String(user.created_at),
  };
}

async function logAdminAction(
  db: DbClient,
  admin: AuthenticatedUser,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
) {
  await db.execute(
    `INSERT INTO admin_activity_logs (id, admin_user_id, admin_email, action, target_type, target_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      admin.id,
      admin.email,
      action,
      targetType,
      targetId,
      details,
      new Date().toISOString(),
    ],
  );
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const authRateLimiter = createRateLimiter({ windowMs: 60_000, max: 25 });
  const downloadRateLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

  // Serve locally uploaded assets safely with path traversal confinement
  app.get('/uploads/:filename', (req, res) => {
    const filename = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      return res.status(404).json({ error: 'File not found' });
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'File not found' });
    }
    return res.sendFile(resolved);
  });

  const requireAuth = async (
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const db = await ensureDbReady();
      const user = await resolveBearerUser(db, req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      if (user.status !== 'active') {
        return res
          .status(403)
          .json({ error: 'Your account has been suspended. Please contact support.' });
      }
      req.authUser = user;
      return next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(500).json({ error: 'Authentication verification failed.' });
    }
  };

  const requireAdmin = async (
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    await requireAuth(req, res, () => {
      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (!req.authUser || req.authUser.role !== 'admin') {
        return res
          .status(403)
          .json({ error: 'Administrator privileges are required.' });
      }
      if (
        configuredAdminEmail &&
        req.authUser.email.toLowerCase() !== configuredAdminEmail
      ) {
        return res
          .status(403)
          .json({ error: 'Administrator privileges are restricted to the configured admin email.' });
      }
      return next();
    });
  };

  // Health
  app.get('/api/health', async (_req, res) => {
    try {
      await ensureDbReady();
      return res.json({ status: 'ok', database: 'connected' });
    } catch (error) {
      return res.status(500).json({
        status: 'error',
        message: error instanceof Error ? error.message : 'Database connection error',
      });
    }
  });

  // =========================================================================
  // PUBLIC CATALOG & DIRECT APK DOWNLOAD ROUTES
  // =========================================================================

  app.get('/api/config/public', async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const publicDomain = await resolveProductionDomain(db);
      return res.json({ publicDomain });
    } catch (error) {
      console.error('GET /api/config/public failed:', error);
      return res.status(500).json({ error: 'Failed to load public configuration.' });
    }
  });

  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const domain = await resolveProductionDomain(db);
      const rows = await db.all<DbRow>(
        `SELECT slug, generated_app_url, updated_at
         FROM applications
         WHERE published = 1
         ORDER BY updated_at DESC`,
      );

      const staticPaths = ['/', '/apps', '/about', '/contact', '/privacy', '/terms'];
      const urlEntries: string[] = staticPaths.map(
        (p) =>
          `  <url>\n    <loc>${escapeXml(`${domain}${p}`)}</loc>\n    <changefreq>${p === '/' || p === '/apps' ? 'daily' : 'monthly'}</changefreq>\n    <priority>${p === '/' ? '1.0' : '0.8'}</priority>\n  </url>`,
      );

      for (const r of rows) {
        const slug = String(r.slug);
        const storedUrl = String(r.generated_app_url ?? '').trim();
        const loc = storedUrl.startsWith('http') ? storedUrl : `${domain}/apps/${slug}`;
        const lastmod = String(r.updated_at ?? '').slice(0, 10);
        urlEntries.push(
          `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`,
        );
      }

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries.join('\n')}\n</urlset>`,
      );
    } catch (error) {
      console.error('GET /sitemap.xml failed:', error);
      return res.status(500).type('text/plain').send('Failed to generate sitemap.');
    }
  });

  app.get('/apps-page/:slug', async (req, res) => {
    try {
      const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');
      const rootIndex = path.resolve(process.cwd(), 'index.html');
      const indexFile = fs.existsSync(distIndex) ? distIndex : rootIndex;
      if (!fs.existsSync(indexFile)) {
        return res.status(404).send('HTML template not found.');
      }

      const templateHtml = fs.readFileSync(indexFile, 'utf8');
      const result = await renderAppPageHtml({
        templateHtml,
        slug: String(req.params.slug || ''),
        requestOrigin: `${req.protocol}://${req.get('host')}`,
      });

      if (result.redirectTo) {
        return res.redirect(301, result.redirectTo);
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Cache-Control',
        result.status === 200 ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store',
      );
      return res.status(result.status).send(result.html);
    } catch (error) {
      console.error('GET /apps-page/:slug failed:', error);
      return res.status(500).send('Failed to render application page.');
    }
  });

  app.get('/api/apps', async (req, res) => {
    try {
      const db = await ensureDbReady();
      const domain = await resolveProductionDomain(db);
      const q = String(req.query.q ?? '').trim().toLowerCase();
      const category = String(req.query.category ?? 'all').trim().toLowerCase();
      const sort = String(req.query.sort ?? 'latest');
      const featuredOnly = req.query.featured === 'true';
      const page = Math.max(1, Number(req.query.page ?? 1) || 1);
      const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 12) || 12));

      const rows = await db.all<DbRow>(
        `SELECT a.*, c.name AS category_name, c.slug AS category_slug
         FROM applications a
         JOIN categories c ON a.category_id = c.id
         WHERE a.published = 1`,
      );

      let apps = rows.map((row) => ({
        ...mapAppRow(row, false, domain),
        categorySlug: String(row.category_slug),
      }));

      if (featuredOnly) {
        apps = apps.filter((a) => a.featured);
      }

      if (category && category !== 'all') {
        apps = apps.filter(
          (a) =>
            a.category.toLowerCase() === category ||
            a.categorySlug.toLowerCase() === category ||
            a.categoryId.toLowerCase() === category,
        );
      }

      if (q) {
        apps = apps.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q) ||
            a.shortDescription.toLowerCase().includes(q) ||
            a.fullDescription.toLowerCase().includes(q) ||
            a.packageId.toLowerCase().includes(q),
        );
      }

      if (sort === 'name-asc') {
        apps.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sort === 'name-desc') {
        apps.sort((a, b) => b.name.localeCompare(a.name));
      } else {
        apps.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      }

      const total = apps.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, totalPages);
      const items = apps.slice(0, safePage * pageSize);

      return res.json({
        items,
        total,
        page: safePage,
        pageSize,
        totalPages,
        hasMore: items.length < total,
      });
    } catch (error) {
      console.error('GET /api/apps failed:', error);
      return res.status(500).json({ error: 'Failed to load applications.' });
    }
  });

  app.get('/api/apps/:slug', async (req, res) => {
    try {
      const db = await ensureDbReady();
      const domain = await resolveProductionDomain(db);
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const row = await db.get<DbRow>(
        `SELECT a.*, c.name AS category_name
         FROM applications a
         JOIN categories c ON a.category_id = c.id
         WHERE LOWER(a.slug) = ? AND a.published = 1`,
        [slug],
      );

      if (row) {
        return res.json({ app: mapAppRow(row, false, domain) });
      }

      const redirectRow = await db.get<DbRow>(
        `SELECT a.slug
         FROM app_slug_redirects r
         JOIN applications a ON r.app_id = a.id
         WHERE LOWER(r.old_slug) = ? AND a.published = 1`,
        [slug],
      );
      if (redirectRow) {
        return res.json({ redirectToSlug: String(redirectRow.slug) });
      }

      return res.status(404).json({ error: 'Application not found.' });
    } catch (error) {
      console.error('GET /api/apps/:slug failed:', error);
      return res.status(500).json({ error: 'Failed to load application details.' });
    }
  });

  app.get('/api/categories', async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const rows = await db.all<DbRow>(
        `SELECT c.id, c.name, c.slug, c.description, COUNT(a.id) AS app_count
         FROM categories c
         JOIN applications a ON a.category_id = c.id AND a.published = 1
         GROUP BY c.id, c.name, c.slug, c.description
         ORDER BY c.name ASC`,
      );

      return res.json({
        categories: rows.map((r) => ({
          id: String(r.id),
          name: String(r.name),
          slug: String(r.slug),
          description: String(r.description),
          appCount: Number(r.app_count),
        })),
      });
    } catch (error) {
      console.error('GET /api/categories failed:', error);
      return res.status(500).json({ error: 'Failed to load categories.' });
    }
  });

  app.post('/api/apps/:id/download', downloadRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const appId = String(req.params.id || '').trim();
      const appRow = await db.get<DbRow>(
        `SELECT id, name, version, apk_download_url, published
         FROM applications
         WHERE id = ? AND published = 1`,
        [appId],
      );

      if (!appRow) {
        return res.status(404).json({ error: 'Published application not found.' });
      }

      const apkUrl = String(appRow.apk_download_url ?? '').trim();
      const validation = validateDirectApkUrl(apkUrl);
      if (!apkUrl || !validation.valid) {
        return res.status(400).json({
          error: 'Download is currently unavailable for this application.',
        });
      }

      const user = await resolveBearerUser(db, req);
      const userId = user && user.status === 'active' ? user.id : null;
      const now = new Date().toISOString();

      await db.execute(
        `INSERT INTO download_records (id, user_id, app_id, app_name, app_version, downloaded_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          userId,
          String(appRow.id),
          String(appRow.name),
          String(appRow.version),
          now,
        ],
      );

      return res.json({
        downloadUrl: apkUrl,
        appName: String(appRow.name),
        appVersion: String(appRow.version),
        recordedAt: now,
      });
    } catch (error) {
      console.error('POST /api/apps/:id/download failed:', error);
      return res.status(500).json({ error: 'Failed to initiate APK download.' });
    }
  });

  // =========================================================================
  // USER AUTHENTICATION & ACCOUNT ROUTES
  // =========================================================================

  app.post('/api/auth/register', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const confirmPassword = String(req.body?.confirmPassword ?? '');

      if (name.length < 2 || name.length > 80) {
        return res
          .status(400)
          .json({ error: 'Name must be between 2 and 80 characters.' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }
      if (password.length < 8 || password.length > 128) {
        return res
          .status(400)
          .json({ error: 'Password must be between 8 and 128 characters.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (configuredAdminEmail && email === configuredAdminEmail) {
        return res
          .status(403)
          .json({ error: 'This email address is reserved for the administrator.' });
      }

      const existing = await db.get<DbRow>(
        `SELECT id FROM users WHERE LOWER(email) = ?`,
        [email],
      );
      if (existing) {
        return res
          .status(409)
          .json({ error: 'An account with this email already exists.' });
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const passwordHash = hashPassword(password);

      // Role is ALWAYS forced to 'user' on public registration
      await db.execute(
        `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'user', 'active', ?, ?)`,
        [id, name, email, passwordHash, now, now],
      );

      const token = signAuthToken({ uid: id, email, role: 'user' });
      return res.status(201).json({
        token,
        user: { id, name, email, role: 'user', status: 'active', createdAt: now },
      });
    } catch (error) {
      console.error('POST /api/auth/register failed:', error);
      return res.status(500).json({ error: 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!isValidEmail(email) || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (configuredAdminEmail && email === configuredAdminEmail) {
        return res.status(403).json({
          error: 'Administrator must sign in through the Admin Login page.',
        });
      }

      const user = await db.get<DbRow>(
        `SELECT id, name, email, password_hash, role, status, created_at
         FROM users WHERE LOWER(email) = ?`,
        [email],
      );

      if (!user || !verifyPassword(password, String(user.password_hash))) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (user.role === 'admin') {
        return res.status(403).json({
          error: 'Administrator accounts must sign in through the Admin Login page.',
        });
      }

      if (user.status === 'suspended') {
        return res
          .status(403)
          .json({ error: 'This account has been suspended by an administrator.' });
      }

      const role = 'user';
      const token = signAuthToken({
        uid: String(user.id),
        email: String(user.email),
        role,
      });

      return res.json({
        token,
        user: {
          id: String(user.id),
          name: String(user.name),
          email: String(user.email),
          role,
          status: String(user.status),
          createdAt: String(user.created_at),
        },
      });
    } catch (error) {
      console.error('POST /api/auth/login failed:', error);
      return res.status(500).json({ error: 'Login failed.' });
    }
  });

  app.post('/api/auth/firebase-session', authRateLimiter, async (req, res) => {
    try {
      const idToken = String(req.body?.idToken ?? '').trim();
      const requestedName = String(req.body?.name ?? '').trim();

      if (!idToken) {
        return res.status(400).json({ error: 'Firebase ID token is required.' });
      }

      const expectedProjectId = (
        process.env.FIREBASE_PROJECT_ID ||
        process.env.VITE_FIREBASE_PROJECT_ID ||
        ''
      ).trim();
      if (!expectedProjectId) {
        return res.status(500).json({
          error:
            'Server Firebase verification is not configured. Set VITE_FIREBASE_PROJECT_ID or FIREBASE_PROJECT_ID in environment variables.',
        });
      }

      let verified;
      try {
        verified = await verifyFirebaseIdToken(idToken, expectedProjectId);
      } catch (verifyErr) {
        return res.status(401).json({
          error:
            verifyErr instanceof Error
              ? verifyErr.message
              : 'Invalid or expired Firebase ID token.',
        });
      }

      const email = verified.email;
      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (configuredAdminEmail && email === configuredAdminEmail) {
        return res.status(403).json({
          error: 'Administrator must sign in through the Admin Login page.',
        });
      }

      const db = await ensureDbReady();
      const existing = await db.get<DbRow>(
        `SELECT id, name, email, role, status, created_at FROM users WHERE LOWER(email) = ?`,
        [email],
      );

      if (existing) {
        if (existing.role === 'admin') {
          return res.status(403).json({
            error: 'Administrator accounts must sign in through the Admin Login page.',
          });
        }
        if (existing.status === 'suspended') {
          return res.status(403).json({
            error: 'This account has been suspended by an administrator.',
          });
        }

        const resolvedName =
          String(existing.name || '').trim() ||
          requestedName ||
          verified.name ||
          email.split('@')[0];

        if (!String(existing.name || '').trim() && resolvedName) {
          await db.execute(
            `UPDATE users SET name = ?, updated_at = ? WHERE id = ?`,
            [resolvedName, new Date().toISOString(), String(existing.id)],
          );
        }

        const token = signAuthToken({
          uid: String(existing.id),
          email: String(existing.email),
          role: 'user',
        });

        return res.json({
          token,
          user: {
            id: String(existing.id),
            name: resolvedName,
            email: String(existing.email),
            role: 'user',
            status: String(existing.status),
            createdAt: String(existing.created_at),
          },
        });
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const displayName = (
        requestedName ||
        verified.name ||
        email.split('@')[0]
      ).slice(0, 80);
      const safeName = displayName.length >= 2 ? displayName : 'AppHub User';
      const firebaseManagedHash = `!firebase:${crypto.randomBytes(24).toString('hex')}`;

      // Role is ALWAYS forced to 'user' on Firebase user session creation
      await db.execute(
        `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'user', 'active', ?, ?)`,
        [id, safeName, email, firebaseManagedHash, now, now],
      );

      const token = signAuthToken({ uid: id, email, role: 'user' });
      return res.status(201).json({
        token,
        user: {
          id,
          name: safeName,
          email,
          role: 'user',
          status: 'active',
          createdAt: now,
        },
      });
    } catch (error) {
      console.error('POST /api/auth/firebase-session failed:', error);
      return res.status(500).json({ error: 'Failed to create user session.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    return res.json({ user: req.authUser });
  });

  app.post('/api/auth/forgot-password', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const user = await db.get<DbRow>(
        `SELECT id, email FROM users WHERE LOWER(email) = ?`,
        [email],
      );

      if (user) {
        const rawToken = crypto.randomBytes(24).toString('hex');
        const tokenHash = hashResetToken(rawToken);
        const now = new Date();
        const expires = new Date(now.getTime() + 15 * 60 * 1000);
        await db.execute(
          `INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            String(user.id),
            tokenHash,
            expires.toISOString(),
            now.toISOString(),
          ],
        );
      }

      return res.json({
        message:
          'If an account exists for that email, a password reset request has been logged. Because no paid SMTP email service is attached in this free-tier setup, ask an administrator to issue your one-time reset token from the Admin User Panel or update your password while signed in.',
      });
    } catch (error) {
      console.error('POST /api/auth/forgot-password failed:', error);
      return res.status(500).json({ error: 'Unable to process password reset.' });
    }
  });

  app.post('/api/auth/reset-password', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const token = String(req.body?.token ?? '').trim();
      const newPassword = String(req.body?.newPassword ?? '');
      const confirmPassword = String(req.body?.confirmPassword ?? '');

      if (!token) {
        return res.status(400).json({ error: 'Reset token is required.' });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res
          .status(400)
          .json({ error: 'New password must be between 8 and 128 characters.' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const tokenHash = hashResetToken(token);
      const resetRow = await db.get<DbRow>(
        `SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?`,
        [tokenHash],
      );

      if (!resetRow || resetRow.used_at) {
        return res.status(400).json({ error: 'Invalid or already used reset token.' });
      }
      if (new Date(String(resetRow.expires_at)).getTime() < Date.now()) {
        return res.status(400).json({ error: 'Reset token has expired.' });
      }

      const now = new Date().toISOString();
      await db.execute(
        `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
        [hashPassword(newPassword), now, String(resetRow.user_id)],
      );
      await db.execute(`UPDATE password_resets SET used_at = ? WHERE id = ?`, [
        now,
        String(resetRow.id),
      ]);

      return res.json({ message: 'Password updated successfully. You may now sign in.' });
    } catch (error) {
      console.error('POST /api/auth/reset-password failed:', error);
      return res.status(500).json({ error: 'Failed to reset password.' });
    }
  });

  // User Profile, Favorites & Download History
  app.patch('/api/user/profile', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const user = req.authUser!;
      const name = req.body?.name !== undefined ? String(req.body.name).trim() : user.name;
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');

      if (name.length < 2 || name.length > 80) {
        return res
          .status(400)
          .json({ error: 'Name must be between 2 and 80 characters.' });
      }

      const now = new Date().toISOString();

      if (newPassword) {
        if (newPassword.length < 8 || newPassword.length > 128) {
          return res
            .status(400)
            .json({ error: 'New password must be between 8 and 128 characters.' });
        }
        const row = await db.get<DbRow>(
          `SELECT password_hash FROM users WHERE id = ?`,
          [user.id],
        );
        if (!row) {
          return res.status(404).json({ error: 'User account not found.' });
        }
        if (String(row.password_hash).startsWith('!firebase:')) {
          return res.status(400).json({
            error: 'Password updates for Firebase accounts must be performed through Firebase Authentication.',
          });
        }
        if (!verifyPassword(currentPassword, String(row.password_hash))) {
          return res
            .status(400)
            .json({ error: 'Current password is incorrect.' });
        }
        await db.execute(
          `UPDATE users SET name = ?, password_hash = ?, updated_at = ? WHERE id = ?`,
          [name, hashPassword(newPassword), now, user.id],
        );
      } else {
        await db.execute(`UPDATE users SET name = ?, updated_at = ? WHERE id = ?`, [
          name,
          now,
          user.id,
        ]);
      }

      return res.json({
        user: { ...user, name },
      });
    } catch (error) {
      console.error('PATCH /api/user/profile failed:', error);
      return res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.get('/api/user/favorites', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const domain = await resolveProductionDomain(db);
      const rows = await db.all<DbRow>(
        `SELECT a.*, c.name AS category_name, f.created_at AS favorited_at
         FROM favorites f
         JOIN applications a ON f.app_id = a.id
         JOIN categories c ON a.category_id = c.id
         WHERE f.user_id = ? AND a.published = 1
         ORDER BY f.created_at DESC`,
        [req.authUser!.id],
      );

      return res.json({
        favorites: rows.map((r) => ({
          ...mapAppRow(r, false, domain),
          favoritedAt: String(r.favorited_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/user/favorites failed:', error);
      return res.status(500).json({ error: 'Failed to load favorites.' });
    }
  });

  app.post('/api/user/favorites/:appId', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const appId = String(req.params.appId || '').trim();
      const appExists = await db.get<DbRow>(
        `SELECT id FROM applications WHERE id = ? AND published = 1`,
        [appId],
      );
      if (!appExists) {
        return res.status(404).json({ error: 'Published application not found.' });
      }

      await db.execute(
        `INSERT OR IGNORE INTO favorites (id, user_id, app_id, created_at) VALUES (?, ?, ?, ?)`,
        [crypto.randomUUID(), req.authUser!.id, appId, new Date().toISOString()],
      );

      return res.status(201).json({ favorited: true });
    } catch (error) {
      console.error('POST /api/user/favorites/:appId failed:', error);
      return res.status(500).json({ error: 'Failed to add favorite.' });
    }
  });

  app.delete(
    '/api/user/favorites/:appId',
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const db = await ensureDbReady();
        const appId = String(req.params.appId || '').trim();
        await db.execute(
          `DELETE FROM favorites WHERE user_id = ? AND app_id = ?`,
          [req.authUser!.id, appId],
        );
        return res.json({ favorited: false });
      } catch (error) {
        console.error('DELETE /api/user/favorites/:appId failed:', error);
        return res.status(500).json({ error: 'Failed to remove favorite.' });
      }
    },
  );

  app.get('/api/user/downloads', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const rows = await db.all<DbRow>(
        `SELECT d.id, d.app_id, d.app_name, d.app_version, d.downloaded_at, a.slug AS app_slug
         FROM download_records d
         LEFT JOIN applications a ON d.app_id = a.id
         WHERE d.user_id = ?
         ORDER BY d.downloaded_at DESC
         LIMIT 100`,
        [req.authUser!.id],
      );

      return res.json({
        downloads: rows.map((r) => ({
          id: String(r.id),
          appId: String(r.app_id),
          appName: String(r.app_name),
          appVersion: String(r.app_version),
          appSlug: r.app_slug ? String(r.app_slug) : null,
          downloadedAt: String(r.downloaded_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/user/downloads failed:', error);
      return res.status(500).json({ error: 'Failed to load download history.' });
    }
  });

  // =========================================================================
  // ADMIN AUTHENTICATION & PROTECTED MANAGEMENT ROUTES
  // =========================================================================

  app.get('/api/admin/bootstrap-status', async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const adminRow = await db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`,
      );
      const adminExists = Number(adminRow?.cnt ?? 0) > 0;
      const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());

      return res.json({
        adminBootstrapRequired: !adminExists && !envPasscodeConfigured,
        envPasscodeConfigured,
      });
    } catch (error) {
      console.error('GET /api/admin/bootstrap-status failed:', error);
      return res.status(500).json({ error: 'Failed to check admin setup status.' });
    }
  });

  app.post('/api/admin/bootstrap', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      if (process.env.ADMIN_PASSCODE?.trim()) {
        return res.status(403).json({
          error:
            'Admin claim is disabled because ADMIN_PASSCODE is configured on the server.',
        });
      }

      const adminRow = await db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`,
      );
      if (Number(adminRow?.cnt ?? 0) > 0) {
        return res.status(403).json({
          error: 'An administrator account has already been claimed.',
        });
      }

      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const confirmPassword = String(req.body?.confirmPassword ?? '');

      if (name.length < 2 || name.length > 80) {
        return res
          .status(400)
          .json({ error: 'Admin name must be between 2 and 80 characters.' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Valid admin email is required.' });
      }
      const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (configuredAdminEmail && email !== configuredAdminEmail) {
        return res.status(403).json({
          error: 'Only the configured administrator email can claim admin access.',
        });
      }
      if (password.length < 10 || password.length > 128) {
        return res
          .status(400)
          .json({ error: 'Admin password must be at least 10 characters.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }

      const existingEmail = await db.get<DbRow>(
        `SELECT id FROM users WHERE LOWER(email) = ?`,
        [email],
      );
      if (existingEmail) {
        return res
          .status(409)
          .json({ error: 'Email is already registered to a standard account.' });
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await db.execute(
        `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', 'active', ?, ?)`,
        [id, name, email, hashPassword(password), now, now],
      );

      const adminUser: AuthenticatedUser = {
        id,
        name,
        email,
        role: 'admin',
        status: 'active',
        createdAt: now,
      };
      await logAdminAction(
        db,
        adminUser,
        'ADMIN_BOOTSTRAPPED',
        'user',
        id,
        `Initial administrator account claimed for ${email}`,
      );

      const token = signAuthToken({ uid: id, email, role: 'admin' });
      return res.status(201).json({ token, user: adminUser });
    } catch (error) {
      console.error('POST /api/admin/bootstrap failed:', error);
      return res.status(500).json({ error: 'Admin bootstrap failed.' });
    }
  });

  app.post('/api/admin/login', authRateLimiter, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!isValidEmail(email) || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

      // Environment-configured admin credentials take exclusive precedence when set
      if (envPasscode) {
        const emailMatches = !envEmail || timingSafeStringEqual(email, envEmail);
        if (!emailMatches || !timingSafeStringEqual(password, envPasscode)) {
          return res.status(401).json({ error: 'Invalid administrator credentials.' });
        }

        let adminRow = await db.get<DbRow>(
          `SELECT id, name, email, role, status, created_at FROM users WHERE LOWER(email) = ?`,
          [email],
        );
        const now = new Date().toISOString();
        if (!adminRow) {
          const newId = crypto.randomUUID();
          await db.execute(
            `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'admin', 'active', ?, ?)`,
            [newId, 'Administrator', email, hashPassword(password), now, now],
          );
          adminRow = {
            id: newId,
            name: 'Administrator',
            email,
            role: 'admin',
            status: 'active',
            created_at: now,
          };
        } else if (adminRow.role !== 'admin') {
          if (envEmail) {
            await db.execute(
              `UPDATE users SET role = 'admin', status = 'active', updated_at = ? WHERE id = ?`,
              [now, String(adminRow.id)],
            );
            adminRow.role = 'admin';
            adminRow.status = 'active';
          } else {
            return res
              .status(403)
              .json({ error: 'Account does not have administrator access.' });
          }
        }

        const token = signAuthToken({
          uid: String(adminRow.id),
          email: String(adminRow.email),
          role: 'admin',
        });
        return res.json({
          token,
          user: {
            id: String(adminRow.id),
            name: String(adminRow.name),
            email: String(adminRow.email),
            role: 'admin',
            status: 'active',
            createdAt: String(adminRow.created_at),
          },
        });
      }

      if (envEmail && !timingSafeStringEqual(email, envEmail)) {
        return res.status(401).json({ error: 'Invalid administrator credentials.' });
      }

      const user = await db.get<DbRow>(
        `SELECT id, name, email, password_hash, role, status, created_at
         FROM users WHERE LOWER(email) = ?`,
        [email],
      );

      if (!user || !verifyPassword(password, String(user.password_hash))) {
        return res.status(401).json({ error: 'Invalid administrator credentials.' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({
          error: 'Access denied. Administrator role is required.',
        });
      }

      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Administrator account is suspended.' });
      }

      const token = signAuthToken({
        uid: String(user.id),
        email: String(user.email),
        role: 'admin',
      });

      return res.json({
        token,
        user: {
          id: String(user.id),
          name: String(user.name),
          email: String(user.email),
          role: 'admin',
          status: 'active',
          createdAt: String(user.created_at),
        },
      });
    } catch (error) {
      console.error('POST /api/admin/login failed:', error);
      return res.status(500).json({ error: 'Admin login failed.' });
    }
  });

  // Admin Stats
  app.get('/api/admin/stats', requireAdmin, async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const appCounts = await db.get<DbRow>(
        `SELECT
           COUNT(*) AS total_apps,
           SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published_apps,
           SUM(CASE WHEN published = 0 THEN 1 ELSE 0 END) AS unpublished_apps
         FROM applications`,
      );
      const userCounts = await db.get<DbRow>(
        `SELECT COUNT(*) AS registered_users FROM users WHERE role = 'user'`,
      );
      const downloadCounts = await db.get<DbRow>(
        `SELECT COUNT(*) AS total_downloads FROM download_records`,
      );
      const recentLogs = await db.all<DbRow>(
        `SELECT id, admin_email, action, target_type, target_id, details, created_at
         FROM admin_activity_logs
         ORDER BY created_at DESC
         LIMIT 20`,
      );
      const recentDownloads = await db.all<DbRow>(
        `SELECT d.id, d.app_id, d.app_name, d.app_version, d.downloaded_at, u.email AS user_email, u.name AS user_name
         FROM download_records d
         LEFT JOIN users u ON d.user_id = u.id
         ORDER BY d.downloaded_at DESC
         LIMIT 20`,
      );

      return res.json({
        totalApps: Number(appCounts?.total_apps ?? 0),
        publishedApps: Number(appCounts?.published_apps ?? 0),
        unpublishedApps: Number(appCounts?.unpublished_apps ?? 0),
        registeredUsers: Number(userCounts?.registered_users ?? 0),
        totalDownloads: Number(downloadCounts?.total_downloads ?? 0),
        recentActivity: recentLogs.map((l) => ({
          id: String(l.id),
          adminEmail: String(l.admin_email),
          action: String(l.action),
          targetType: String(l.target_type),
          targetId: String(l.target_id),
          details: String(l.details),
          createdAt: String(l.created_at),
        })),
        recentDownloads: recentDownloads.map((d) => ({
          id: String(d.id),
          appId: String(d.app_id),
          appName: String(d.app_name),
          appVersion: String(d.app_version),
          userEmail: d.user_email ? String(d.user_email) : null,
          userName: d.user_name ? String(d.user_name) : null,
          downloadedAt: String(d.downloaded_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/stats failed:', error);
      return res.status(500).json({ error: 'Failed to load dashboard statistics.' });
    }
  });

  // GitHub Release APK Asset Resolver (Admin Only)
  app.post('/api/admin/resolve-github-release', requireAdmin, async (req, res) => {
    try {
      const releaseUrl = String(req.body?.releaseUrl ?? '').trim();
      const parsed = parseGitHubReleaseUrl(releaseUrl);
      if (!parsed) {
        return res.status(400).json({
          error:
            'Please provide a valid GitHub Release page URL (e.g., https://github.com/owner/repo/releases/tag/v1.0.0 or /releases/latest).',
        });
      }

      const apiUrl = parsed.isLatest
        ? `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/releases/latest`
        : `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/releases/tags/${encodeURIComponent(parsed.tag!)}`;

      const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'AsifAppHub-ReleaseResolver/1.0',
        'X-GitHub-Api-Version': '2022-11-28',
      };
      const githubToken = process.env.GITHUB_TOKEN?.trim();
      if (githubToken) {
        headers.Authorization = `Bearer ${githubToken}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      let ghResponse: globalThis.Response;
      try {
        ghResponse = await fetch(apiUrl, { headers, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }

      if (ghResponse.status === 404) {
        return res.status(404).json({
          error:
            'GitHub Release not found. Verify the repository is public (or GITHUB_TOKEN is configured) and the release tag exists.',
        });
      }
      if (ghResponse.status === 403 || ghResponse.status === 429) {
        return res.status(502).json({
          error:
            'GitHub API rate limit reached or access denied. Add GITHUB_TOKEN in server environment variables or paste the direct .apk asset URL manually.',
        });
      }
      if (!ghResponse.ok) {
        return res.status(502).json({
          error: `GitHub Releases API returned HTTP ${ghResponse.status}. Please verify the release URL or paste the direct .apk asset URL.`,
        });
      }

      const data = (await ghResponse.json()) as {
        tag_name?: string;
        name?: string;
        html_url?: string;
        assets?: Array<{
          name?: string;
          size?: number;
          browser_download_url?: string;
          content_type?: string;
        }>;
      };

      const rawAssets = Array.isArray(data.assets) ? data.assets : [];
      const apkAssets = rawAssets
        .filter((asset) => {
          const name = String(asset.name ?? '').toLowerCase();
          const url = String(asset.browser_download_url ?? '').trim();
          return name.endsWith('.apk') && url.length > 0 && validateDirectApkUrl(url).valid;
        })
        .map((asset) => {
          const sizeBytes = Number(asset.size ?? 0);
          return {
            name: String(asset.name),
            sizeBytes,
            sizeFormatted: formatBytes(sizeBytes),
            browserDownloadUrl: String(asset.browser_download_url),
            contentType: String(asset.content_type ?? 'application/vnd.android.package-archive'),
          };
        });

      if (apkAssets.length === 0) {
        return res.status(404).json({
          error:
            'No .apk release asset was found on this GitHub release. Upload a compiled .apk asset to the release first.',
        });
      }

      return res.json({
        releaseUrl: String(data.html_url || parsed.canonicalReleaseUrl),
        owner: parsed.owner,
        repo: parsed.repo,
        tag: String(data.tag_name || parsed.tag || 'latest'),
        releaseName: String(data.name || data.tag_name || ''),
        apkAssets,
        selectedAsset: apkAssets[0],
        multipleAssets: apkAssets.length > 1,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return res.status(504).json({
          error: 'Timed out while querying GitHub Releases API. Please try again.',
        });
      }
      console.error('POST /api/admin/resolve-github-release failed:', error);
      return res.status(500).json({
        error: 'Failed to resolve GitHub release APK asset.',
      });
    }
  });

  // Admin Apps CRUD
  app.get('/api/admin/apps', requireAdmin, async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const domain = await resolveProductionDomain(db);
      const rows = await db.all<DbRow>(
        `SELECT a.*, c.name AS category_name,
         (SELECT COUNT(*) FROM download_records d WHERE d.app_id = a.id) AS download_count
         FROM applications a
         JOIN categories c ON a.category_id = c.id
         ORDER BY a.updated_at DESC`,
      );

      return res.json({
        apps: rows.map((r) => ({
          ...mapAppRow(r, true, domain),
          downloadCount: Number(r.download_count ?? 0),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/apps failed:', error);
      return res.status(500).json({ error: 'Failed to load applications.' });
    }
  });

  app.get('/api/admin/apps/check-slug', requireAdmin, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const rawSlug = String(req.query.slug ?? '');
      const excludeId = String(req.query.excludeId ?? '').trim();
      const candidate = slugify(rawSlug);

      if (!candidate || !isValidSlug(candidate)) {
        return res.json({
          slug: candidate,
          available: false,
          reason: 'Slug must use lowercase letters, numbers, and hyphens (2+ chars).',
          suggestedSlug: '',
        });
      }

      const isTaken = async (testSlug: string): Promise<boolean> => {
        const appRow = await db.get<DbRow>(
          `SELECT id FROM applications WHERE LOWER(slug) = ? AND id != ?`,
          [testSlug, excludeId],
        );
        if (appRow) return true;
        const redirectRow = await db.get<DbRow>(
          `SELECT app_id FROM app_slug_redirects WHERE LOWER(old_slug) = ? AND app_id != ?`,
          [testSlug, excludeId],
        );
        return Boolean(redirectRow);
      };

      if (!(await isTaken(candidate))) {
        return res.json({
          slug: candidate,
          available: true,
          reason: '',
          suggestedSlug: candidate,
        });
      }

      let suffix = 2;
      let suggested = `${candidate}-${suffix}`;
      while (suffix < 100 && (await isTaken(suggested))) {
        suffix += 1;
        suggested = `${candidate}-${suffix}`;
      }

      return res.json({
        slug: candidate,
        available: false,
        reason: `The URL "/apps/${candidate}" is already assigned to another application.`,
        suggestedSlug: suggested,
      });
    } catch (error) {
      console.error('GET /api/admin/apps/check-slug failed:', error);
      return res.status(500).json({ error: 'Failed to verify slug availability.' });
    }
  });

  app.post('/api/admin/apps', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const b = req.body ?? {};

      const name = String(b.name ?? '').trim();
      const slug = slugify(String(b.slug || name));
      const shortDescription = String(b.shortDescription ?? '').trim();
      const fullDescription = String(b.fullDescription ?? shortDescription).trim();
      const categoryId = String(b.categoryId ?? '').trim();
      const platform = String(b.platform ?? 'Android').trim() || 'Android';
      const version = String(b.version ?? '').trim();
      const apkSize = String(b.apkSize ?? '').trim();
      const packageId = String(b.packageId ?? '').trim();
      const minimumAndroidVersion = String(b.minimumAndroidVersion ?? '').trim();
      const compatibility = String(b.compatibility ?? 'Android smartphones & tablets').trim();
      const apkDownloadUrl = String(b.apkDownloadUrl ?? '').trim();
      const githubReleaseUrl = String(b.githubReleaseUrl ?? '').trim();
      const downloadButtonText =
        String(b.downloadButtonText ?? 'Download APK').trim().slice(0, 60) || 'Download APK';
      const logo = String(b.logo ?? '').trim();
      const privacyUrl = String(b.privacyUrl ?? '/privacy').trim() || '/privacy';
      const privacySummary = String(b.privacySummary ?? '').trim();
      const releaseDate = String(b.releaseDate ?? `v${version}`).trim();
      const published = Boolean(b.published);
      const featured = Boolean(b.featured);
      const features = Array.isArray(b.features)
        ? b.features.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      const installationInstructions = Array.isArray(b.installationInstructions)
        ? b.installationInstructions.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      const screenshots = Array.isArray(b.screenshots) ? b.screenshots : [];
      const whatsNew = Array.isArray(b.whatsNew) ? b.whatsNew : [];
      const faq = Array.isArray(b.faq) ? b.faq : [];

      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({ error: 'Application name is required (2–100 chars).' });
      }
      if (!isValidSlug(slug)) {
        return res.status(400).json({ error: 'Valid URL slug is required (lowercase letters, numbers, hyphens).' });
      }
      if (!shortDescription || shortDescription.length > 300) {
        return res.status(400).json({ error: 'Short description is required (max 300 chars).' });
      }
      if (!version || !apkSize || !packageId) {
        return res.status(400).json({ error: 'Version, APK size, and Package ID are required.' });
      }

      const categoryExists = await db.get<DbRow>(
        `SELECT id FROM categories WHERE id = ?`,
        [categoryId],
      );
      if (!categoryExists) {
        return res.status(400).json({ error: 'Selected category does not exist.' });
      }

      const slugExists = await db.get<DbRow>(
        `SELECT id FROM applications WHERE LOWER(slug) = ?`,
        [slug],
      );
      const redirectConflict = await db.get<DbRow>(
        `SELECT app_id FROM app_slug_redirects WHERE LOWER(old_slug) = ?`,
        [slug],
      );
      if (slugExists || redirectConflict) {
        return res.status(409).json({ error: `The URL slug "/apps/${slug}" is already in use.` });
      }

      const apkValidation = validateDirectApkUrl(apkDownloadUrl);
      if (!apkValidation.valid) {
        return res.status(400).json({ error: apkValidation.reason });
      }
      if (published && !apkDownloadUrl) {
        return res.status(400).json({
          error: 'APK Direct Download URL is required before publishing an application. Save as Draft if the APK asset URL is not ready yet.',
        });
      }
      if (!isSafeMediaUrl(logo)) {
        return res.status(400).json({ error: 'Invalid logo image URL.' });
      }
      if (!isSafeMediaUrl(privacyUrl)) {
        return res.status(400).json({ error: 'Invalid privacy policy URL.' });
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const productionDomain = await resolveProductionDomain(db);
      const generatedAppUrl = `${productionDomain}/apps/${slug}`;

      await db.execute(
        `INSERT INTO applications (
          id, slug, name, short_description, full_description, logo, screenshots_json,
          category_id, version, apk_size, package_id, minimum_android_version, compatibility,
          apk_download_url, github_release_url, generated_app_url, platform, download_button_text, installation_instructions_json,
          features_json, whats_new_json, privacy_url, privacy_summary, faq_json, published, featured, release_date,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          slug,
          name,
          shortDescription,
          fullDescription,
          logo,
          JSON.stringify(screenshots),
          categoryId,
          version,
          apkSize,
          packageId,
          minimumAndroidVersion,
          compatibility,
          apkDownloadUrl,
          githubReleaseUrl,
          generatedAppUrl,
          platform,
          downloadButtonText,
          JSON.stringify(installationInstructions),
          JSON.stringify(features),
          JSON.stringify(whatsNew),
          privacyUrl,
          privacySummary,
          JSON.stringify(faq),
          published ? 1 : 0,
          featured ? 1 : 0,
          releaseDate,
          now,
          now,
        ],
      );

      await db.execute(
        `INSERT INTO app_versions (id, app_id, version, apk_size, apk_download_url, release_notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [crypto.randomUUID(), id, version, apkSize, apkDownloadUrl, `Version ${version} created.`, now],
      );

      await logAdminAction(
        db,
        req.authUser!,
        'APP_CREATED',
        'application',
        id,
        `Created ${name} (${version}) [${published ? 'Published' : 'Draft'}] at ${generatedAppUrl}`,
      );

      const created = await db.get<DbRow>(
        `SELECT a.*, c.name AS category_name FROM applications a JOIN categories c ON a.category_id = c.id WHERE a.id = ?`,
        [id],
      );
      return res.status(201).json({ app: mapAppRow(created!, true, productionDomain) });
    } catch (error) {
      console.error('POST /api/admin/apps failed:', error);
      return res.status(500).json({ error: 'Failed to create application.' });
    }
  });

  app.put('/api/admin/apps/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const id = String(req.params.id || '').trim();
      const existing = await db.get<DbRow>(
        `SELECT * FROM applications WHERE id = ?`,
        [id],
      );
      if (!existing) {
        return res.status(404).json({ error: 'Application not found.' });
      }

      const b = req.body ?? {};
      const name = String(b.name ?? existing.name).trim();
      const slug = slugify(String(b.slug ?? existing.slug));
      const shortDescription = String(b.shortDescription ?? existing.short_description).trim();
      const fullDescription = String(b.fullDescription ?? existing.full_description).trim();
      const categoryId = String(b.categoryId ?? existing.category_id).trim();
      const platform = String(b.platform ?? existing.platform ?? 'Android').trim() || 'Android';
      const version = String(b.version ?? existing.version).trim();
      const apkSize = String(b.apkSize ?? existing.apk_size).trim();
      const packageId = String(b.packageId ?? existing.package_id).trim();
      const minimumAndroidVersion = String(
        b.minimumAndroidVersion ?? existing.minimum_android_version,
      ).trim();
      const compatibility = String(b.compatibility ?? existing.compatibility).trim();
      const apkDownloadUrl = String(b.apkDownloadUrl ?? existing.apk_download_url).trim();
      const githubReleaseUrl = String(
        b.githubReleaseUrl ?? existing.github_release_url,
      ).trim();
      const downloadButtonText =
        String(b.downloadButtonText ?? existing.download_button_text ?? 'Download APK')
          .trim()
          .slice(0, 60) || 'Download APK';
      const logo = String(b.logo ?? existing.logo).trim();
      const privacyUrl = String(b.privacyUrl ?? existing.privacy_url).trim() || '/privacy';
      const privacySummary = String(
        b.privacySummary ?? existing.privacy_summary,
      ).trim();
      const releaseDate = String(b.releaseDate ?? existing.release_date).trim();
      const published =
        b.published !== undefined ? Boolean(b.published) : Number(existing.published) === 1;
      const featured =
        b.featured !== undefined ? Boolean(b.featured) : Number(existing.featured) === 1;

      const features = Array.isArray(b.features)
        ? b.features.map((x: unknown) => String(x).trim()).filter(Boolean)
        : parseJsonSafe(existing.features_json, []);
      const installationInstructions = Array.isArray(b.installationInstructions)
        ? b.installationInstructions.map((x: unknown) => String(x).trim()).filter(Boolean)
        : parseJsonSafe(existing.installation_instructions_json, []);
      const screenshots = Array.isArray(b.screenshots)
        ? b.screenshots
        : parseJsonSafe(existing.screenshots_json, []);
      const whatsNew = Array.isArray(b.whatsNew)
        ? b.whatsNew
        : parseJsonSafe(existing.whats_new_json, []);
      const faq = Array.isArray(b.faq) ? b.faq : parseJsonSafe(existing.faq_json, []);

      if (!name || !isValidSlug(slug) || !shortDescription || !version || !apkSize || !packageId) {
        return res.status(400).json({ error: 'Required application fields are missing or invalid.' });
      }

      const duplicateSlug = await db.get<DbRow>(
        `SELECT id FROM applications WHERE LOWER(slug) = ? AND id != ?`,
        [slug, id],
      );
      const duplicateRedirect = await db.get<DbRow>(
        `SELECT app_id FROM app_slug_redirects WHERE LOWER(old_slug) = ? AND app_id != ?`,
        [slug, id],
      );
      if (duplicateSlug || duplicateRedirect) {
        return res.status(409).json({ error: `Slug "/apps/${slug}" is already used by another app.` });
      }

      const categoryExists = await db.get<DbRow>(
        `SELECT id FROM categories WHERE id = ?`,
        [categoryId],
      );
      if (!categoryExists) {
        return res.status(400).json({ error: 'Selected category does not exist.' });
      }

      const apkValidation = validateDirectApkUrl(apkDownloadUrl);
      if (!apkValidation.valid) {
        return res.status(400).json({ error: apkValidation.reason });
      }
      if (
        published &&
        !apkDownloadUrl &&
        Number(existing.published) === 0
      ) {
        return res.status(400).json({
          error: 'APK Direct Download URL is required before publishing an application.',
        });
      }
      if (!isSafeMediaUrl(logo)) {
        return res.status(400).json({ error: 'Invalid logo image URL.' });
      }
      if (!isSafeMediaUrl(privacyUrl)) {
        return res.status(400).json({ error: 'Invalid privacy policy URL.' });
      }

      const now = new Date().toISOString();
      const previousSlug = String(existing.slug);
      const productionDomain = await resolveProductionDomain(db);
      const generatedAppUrl = `${productionDomain}/apps/${slug}`;
      await db.execute(
        `UPDATE applications SET
          slug = ?, name = ?, short_description = ?, full_description = ?, logo = ?,
          screenshots_json = ?, category_id = ?, version = ?, apk_size = ?, package_id = ?,
          minimum_android_version = ?, compatibility = ?, apk_download_url = ?, github_release_url = ?,
          generated_app_url = ?, platform = ?, download_button_text = ?, installation_instructions_json = ?,
          features_json = ?, whats_new_json = ?, privacy_url = ?, privacy_summary = ?,
          faq_json = ?, published = ?, featured = ?, release_date = ?, updated_at = ?
         WHERE id = ?`,
        [
          slug,
          name,
          shortDescription,
          fullDescription,
          logo,
          JSON.stringify(screenshots),
          categoryId,
          version,
          apkSize,
          packageId,
          minimumAndroidVersion,
          compatibility,
          apkDownloadUrl,
          githubReleaseUrl,
          generatedAppUrl,
          platform,
          downloadButtonText,
          JSON.stringify(installationInstructions),
          JSON.stringify(features),
          JSON.stringify(whatsNew),
          privacyUrl,
          privacySummary,
          JSON.stringify(faq),
          published ? 1 : 0,
          featured ? 1 : 0,
          releaseDate,
          now,
          id,
        ],
      );

      // Preserve old URLs via redirect when Admin intentionally changes a slug
      if (slug !== previousSlug) {
        await db.execute(
          `DELETE FROM app_slug_redirects WHERE LOWER(old_slug) = ?`,
          [slug],
        );
        await db.execute(
          `INSERT OR REPLACE INTO app_slug_redirects (old_slug, app_id, created_at)
           VALUES (?, ?, ?)`,
          [previousSlug, id, now],
        );
      }

      if (
        version !== String(existing.version) ||
        apkDownloadUrl !== String(existing.apk_download_url)
      ) {
        await db.execute(
          `INSERT INTO app_versions (id, app_id, version, apk_size, apk_download_url, release_notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            id,
            version,
            apkSize,
            apkDownloadUrl,
            `Updated to version ${version}`,
            now,
          ],
        );
      }

      await logAdminAction(
        db,
        req.authUser!,
        'APP_UPDATED',
        'application',
        id,
        `Updated ${name} (v${version}) at ${generatedAppUrl}${slug !== previousSlug ? ` (redirected from /apps/${previousSlug})` : ''}`,
      );

      const updated = await db.get<DbRow>(
        `SELECT a.*, c.name AS category_name FROM applications a JOIN categories c ON a.category_id = c.id WHERE a.id = ?`,
        [id],
      );
      return res.json({ app: mapAppRow(updated!, true, productionDomain) });
    } catch (error) {
      console.error('PUT /api/admin/apps/:id failed:', error);
      return res.status(500).json({ error: 'Failed to update application.' });
    }
  });

  app.patch(
    '/api/admin/apps/:id/publish',
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const db = await ensureDbReady();
        const id = String(req.params.id || '').trim();
        const existing = await db.get<DbRow>(
          `SELECT id, name, published, apk_download_url FROM applications WHERE id = ?`,
          [id],
        );
        if (!existing) {
          return res.status(404).json({ error: 'Application not found.' });
        }

        const published = Boolean(req.body?.published);
        const currentApkUrl = String(existing.apk_download_url ?? '').trim();
        if (published && !currentApkUrl && id !== 'eyecare-2020') {
          return res.status(400).json({
            error: 'Add a verified direct APK Download URL before publishing this application.',
          });
        }

        const now = new Date().toISOString();
        await db.execute(
          `UPDATE applications SET published = ?, updated_at = ? WHERE id = ?`,
          [published ? 1 : 0, now, id],
        );

        await logAdminAction(
          db,
          req.authUser!,
          published ? 'APP_PUBLISHED' : 'APP_UNPUBLISHED',
          'application',
          id,
          `${published ? 'Published' : 'Unpublished'} ${String(existing.name)}`,
        );

        return res.json({ id, published });
      } catch (error) {
        console.error('PATCH /api/admin/apps/:id/publish failed:', error);
        return res.status(500).json({ error: 'Failed to change publish status.' });
      }
    },
  );

  app.delete('/api/admin/apps/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const id = String(req.params.id || '').trim();
      const existing = await db.get<DbRow>(
        `SELECT id, name FROM applications WHERE id = ?`,
        [id],
      );
      if (!existing) {
        return res.status(404).json({ error: 'Application not found.' });
      }

      await db.execute(`DELETE FROM applications WHERE id = ?`, [id]);
      await logAdminAction(
        db,
        req.authUser!,
        'APP_DELETED',
        'application',
        id,
        `Deleted application ${String(existing.name)}`,
      );

      return res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/apps/:id failed:', error);
      return res.status(500).json({ error: 'Failed to delete application.' });
    }
  });

  // Admin Image Upload (App Logo & Screenshots)
  app.post('/api/admin/upload', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const mimeType = String(req.body?.mimeType ?? '').toLowerCase();
      const dataBase64 = String(req.body?.dataBase64 ?? '');

      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp',
      };
      const ext = extMap[mimeType];
      if (!ext) {
        return res
          .status(400)
          .json({ error: 'Only PNG, JPEG, and WebP images are supported.' });
      }

      const cleanedBase64 = dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, '');
      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
        return res
          .status(400)
          .json({ error: 'Image must be non-empty and under 2 MB.' });
      }

      const filename = `${crypto.randomUUID()}.${ext}`;

      // Save to disk when writable (local/preview); gracefully fall back to compact data URI in read-only serverless environments
      try {
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        const target = path.resolve(UPLOADS_DIR, filename);
        if (!target.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: 'Invalid upload path.' });
        }
        fs.writeFileSync(target, buffer);
        return res.status(201).json({ url: `/uploads/${filename}` });
      } catch {
        if (buffer.length <= 350 * 1024) {
          return res
            .status(201)
            .json({ url: `data:${mimeType};base64,${cleanedBase64}` });
        }
        return res.status(500).json({
          error:
            'File storage is read-only in this environment. Use an external HTTPS image URL or keep images under 350 KB.',
        });
      }
    } catch (error) {
      console.error('POST /api/admin/upload failed:', error);
      return res.status(500).json({ error: 'Image upload failed.' });
    }
  });

  // Admin Category Management
  app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const rows = await db.all<DbRow>(
        `SELECT c.id, c.name, c.slug, c.description, COUNT(a.id) AS app_count
         FROM categories c
         LEFT JOIN applications a ON a.category_id = c.id
         GROUP BY c.id, c.name, c.slug, c.description
         ORDER BY c.name ASC`,
      );
      return res.json({
        categories: rows.map((r) => ({
          id: String(r.id),
          name: String(r.name),
          slug: String(r.slug),
          description: String(r.description),
          appCount: Number(r.app_count ?? 0),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/categories failed:', error);
      return res.status(500).json({ error: 'Failed to load categories.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const name = String(req.body?.name ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const slug = slugify(name);

      if (name.length < 2 || name.length > 60 || !isValidSlug(slug)) {
        return res.status(400).json({ error: 'Valid category name (2–60 chars) is required.' });
      }

      const dup = await db.get<DbRow>(
        `SELECT id FROM categories WHERE LOWER(name) = ? OR LOWER(slug) = ?`,
        [name.toLowerCase(), slug],
      );
      if (dup) {
        return res.status(409).json({ error: 'Category already exists.' });
      }

      const id = `cat-${slug}-${crypto.randomUUID().slice(0, 6)}`;
      const now = new Date().toISOString();
      await db.execute(
        `INSERT INTO categories (id, name, slug, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          name,
          slug,
          description || `Android applications in the ${name} category.`,
          now,
          now,
        ],
      );

      await logAdminAction(
        db,
        req.authUser!,
        'CATEGORY_CREATED',
        'category',
        id,
        `Created category "${name}"`,
      );

      return res.status(201).json({
        category: {
          id,
          name,
          slug,
          description: description || `Android applications in the ${name} category.`,
          appCount: 0,
        },
      });
    } catch (error) {
      console.error('POST /api/admin/categories failed:', error);
      return res.status(500).json({ error: 'Failed to create category.' });
    }
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const id = String(req.params.id || '').trim();
      const existing = await db.get<DbRow>(
        `SELECT * FROM categories WHERE id = ?`,
        [id],
      );
      if (!existing) {
        return res.status(404).json({ error: 'Category not found.' });
      }

      const name = String(req.body?.name ?? existing.name).trim();
      const description = String(req.body?.description ?? existing.description).trim();
      const slug = slugify(name);

      if (name.length < 2 || name.length > 60 || !isValidSlug(slug)) {
        return res.status(400).json({ error: 'Valid category name is required.' });
      }

      const dup = await db.get<DbRow>(
        `SELECT id FROM categories WHERE (LOWER(name) = ? OR LOWER(slug) = ?) AND id != ?`,
        [name.toLowerCase(), slug, id],
      );
      if (dup) {
        return res.status(409).json({ error: 'Another category already uses this name.' });
      }

      await db.execute(
        `UPDATE categories SET name = ?, slug = ?, description = ?, updated_at = ? WHERE id = ?`,
        [name, slug, description, new Date().toISOString(), id],
      );

      await logAdminAction(
        db,
        req.authUser!,
        'CATEGORY_UPDATED',
        'category',
        id,
        `Updated category "${name}"`,
      );

      return res.json({ category: { id, name, slug, description } });
    } catch (error) {
      console.error('PUT /api/admin/categories/:id failed:', error);
      return res.status(500).json({ error: 'Failed to update category.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const id = String(req.params.id || '').trim();
      const reassignTo = String(req.query.reassignTo ?? '').trim();

      const existing = await db.get<DbRow>(
        `SELECT id, name FROM categories WHERE id = ?`,
        [id],
      );
      if (!existing) {
        return res.status(404).json({ error: 'Category not found.' });
      }

      const usage = await db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM applications WHERE category_id = ?`,
        [id],
      );
      const count = Number(usage?.cnt ?? 0);

      if (count > 0) {
        if (!reassignTo || reassignTo === id) {
          return res.status(409).json({
            error: `Cannot delete "${String(existing.name)}" because ${count} application(s) use it. Select a replacement category first.`,
          });
        }
        const targetCat = await db.get<DbRow>(
          `SELECT id FROM categories WHERE id = ?`,
          [reassignTo],
        );
        if (!targetCat) {
          return res.status(400).json({ error: 'Replacement category not found.' });
        }
        await db.execute(
          `UPDATE applications SET category_id = ?, updated_at = ? WHERE category_id = ?`,
          [reassignTo, new Date().toISOString(), id],
        );
      }

      await db.execute(`DELETE FROM categories WHERE id = ?`, [id]);
      await logAdminAction(
        db,
        req.authUser!,
        'CATEGORY_DELETED',
        'category',
        id,
        `Deleted category "${String(existing.name)}"`,
      );

      return res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/categories/:id failed:', error);
      return res.status(500).json({ error: 'Failed to delete category.' });
    }
  });

  // Admin User Management
  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const rows = await db.all<DbRow>(
        `SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
           (SELECT COUNT(*) FROM download_records d WHERE d.user_id = u.id) AS download_count,
           (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count
         FROM users u
         ORDER BY u.created_at DESC`,
      );

      return res.json({
        users: rows.map((u) => ({
          id: String(u.id),
          name: String(u.name),
          email: String(u.email),
          role: u.role === 'admin' ? 'admin' : 'user',
          status: u.status === 'suspended' ? 'suspended' : 'active',
          createdAt: String(u.created_at),
          downloadCount: Number(u.download_count ?? 0),
          favoriteCount: Number(u.favorite_count ?? 0),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/users failed:', error);
      return res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  app.patch(
    '/api/admin/users/:id/status',
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const db = await ensureDbReady();
        const targetId = String(req.params.id || '').trim();
        const status = req.body?.status === 'suspended' ? 'suspended' : 'active';

        if (targetId === req.authUser!.id && status === 'suspended') {
          return res
            .status(400)
            .json({ error: 'You cannot suspend your own administrator account.' });
        }

        const user = await db.get<DbRow>(
          `SELECT id, email, role FROM users WHERE id = ?`,
          [targetId],
        );
        if (!user) {
          return res.status(404).json({ error: 'User not found.' });
        }

        await db.execute(
          `UPDATE users SET status = ?, updated_at = ? WHERE id = ?`,
          [status, new Date().toISOString(), targetId],
        );

        await logAdminAction(
          db,
          req.authUser!,
          status === 'suspended' ? 'USER_SUSPENDED' : 'USER_ACTIVATED',
          'user',
          targetId,
          `Set account ${String(user.email)} to ${status}`,
        );

        return res.json({ id: targetId, status });
      } catch (error) {
        console.error('PATCH /api/admin/users/:id/status failed:', error);
        return res.status(500).json({ error: 'Failed to update user status.' });
      }
    },
  );

  app.get('/api/admin/users/:id/downloads', requireAdmin, async (req, res) => {
    try {
      const db = await ensureDbReady();
      const targetId = String(req.params.id || '').trim();
      const rows = await db.all<DbRow>(
        `SELECT id, app_id, app_name, app_version, downloaded_at
         FROM download_records
         WHERE user_id = ?
         ORDER BY downloaded_at DESC
         LIMIT 50`,
        [targetId],
      );

      return res.json({
        downloads: rows.map((r) => ({
          id: String(r.id),
          appId: String(r.app_id),
          appName: String(r.app_name),
          appVersion: String(r.app_version),
          downloadedAt: String(r.downloaded_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/users/:id/downloads failed:', error);
      return res.status(500).json({ error: 'Failed to load user download history.' });
    }
  });

  app.post(
    '/api/admin/users/:id/reset-token',
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const db = await ensureDbReady();
        const targetId = String(req.params.id || '').trim();
        const user = await db.get<DbRow>(
          `SELECT id, email FROM users WHERE id = ?`,
          [targetId],
        );
        if (!user) {
          return res.status(404).json({ error: 'User not found.' });
        }

        const rawToken = crypto.randomBytes(20).toString('hex');
        const tokenHash = hashResetToken(rawToken);
        const now = new Date();
        const expires = new Date(now.getTime() + 30 * 60 * 1000);

        await db.execute(
          `INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            targetId,
            tokenHash,
            expires.toISOString(),
            now.toISOString(),
          ],
        );

        await logAdminAction(
          db,
          req.authUser!,
          'USER_RESET_TOKEN_ISSUED',
          'user',
          targetId,
          `Issued one-time 30-min password reset token for ${String(user.email)}`,
        );

        return res.json({
          token: rawToken,
          expiresAt: expires.toISOString(),
        });
      } catch (error) {
        console.error('POST /api/admin/users/:id/reset-token failed:', error);
        return res.status(500).json({ error: 'Failed to issue password reset token.' });
      }
    },
  );

  // Website Settings
  app.get('/api/admin/settings', requireAdmin, async (_req, res) => {
    try {
      const db = await ensureDbReady();
      const rows = await db.all<DbRow>(`SELECT key, value FROM website_settings`);
      const settings: Record<string, string> = {};
      for (const r of rows) {
        settings[String(r.key)] = String(r.value);
      }
      settings.publicDomain = await resolveProductionDomain(db);
      return res.json({ settings });
    } catch (error) {
      console.error('GET /api/admin/settings failed:', error);
      return res.status(500).json({ error: 'Failed to load website settings.' });
    }
  });

  app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const db = await ensureDbReady();
      const siteName = String(req.body?.siteName ?? 'Asif AppHub').trim().slice(0, 80) || 'Asif AppHub';
      const tagline =
        String(req.body?.tagline ?? 'Discover. Download. Enjoy.').trim().slice(0, 140) ||
        'Discover. Download. Enjoy.';
      const rawDomain = req.body?.publicDomain !== undefined ? String(req.body.publicDomain).trim() : '';
      let publicDomain = await resolveProductionDomain(db);

      if (rawDomain) {
        const normalized = normalizeDomainOrigin(rawDomain);
        if (!normalized) {
          return res.status(400).json({
            error:
              'Please enter a valid production HTTPS domain (e.g., https://asifapphub.netlify.app). Ephemeral preview hosts are not allowed.',
          });
        }
        publicDomain = normalized;
      }

      const now = new Date().toISOString();

      await db.execute(
        `INSERT INTO website_settings (key, value, updated_at) VALUES ('siteName', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [siteName, now],
      );
      await db.execute(
        `INSERT INTO website_settings (key, value, updated_at) VALUES ('tagline', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [tagline, now],
      );
      if (rawDomain) {
        await db.execute(
          `INSERT INTO website_settings (key, value, updated_at) VALUES ('publicDomain', ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          [publicDomain, now],
        );
        await db.execute(
          `UPDATE applications SET generated_app_url = ? || '/apps/' || slug, updated_at = updated_at`,
          [publicDomain],
        );
      }

      await logAdminAction(
        db,
        req.authUser!,
        'SETTINGS_UPDATED',
        'website_settings',
        'global',
        `Updated website settings (${siteName}, domain: ${publicDomain})`,
      );

      return res.json({ settings: { siteName, tagline, publicDomain } });
    } catch (error) {
      console.error('PUT /api/admin/settings failed:', error);
      return res.status(500).json({ error: 'Failed to update settings.' });
    }
  });

  return app;
}
