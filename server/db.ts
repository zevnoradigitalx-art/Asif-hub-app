import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type SqlParam = string | number | null;

export interface DbRow {
  [key: string]: unknown;
}

export interface DbClient {
  execute(sql: string, params?: SqlParam[]): Promise<{ rows: DbRow[]; changes: number }>;
  execScript(sql: string): Promise<void>;
  get<T extends DbRow = DbRow>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  all<T extends DbRow = DbRow>(sql: string, params?: SqlParam[]): Promise<T[]>;
}

const DEFAULT_CATEGORIES = [
  {
    id: 'cat-health-productivity',
    name: 'Health & Productivity',
    slug: 'health-and-productivity',
    description:
      'Applications built to support healthy digital habits, eye comfort, and focused daily routines.',
  },
  {
    id: 'cat-productivity',
    name: 'Productivity',
    slug: 'productivity',
    description: 'Focused tools for organizing tasks, workflows, and everyday schedules.',
  },
  {
    id: 'cat-education',
    name: 'Education',
    slug: 'education',
    description: 'Learning utilities and reference companions for students and lifelong learners.',
  },
  {
    id: 'cat-finance',
    name: 'Finance',
    slug: 'finance',
    description: 'Practical personal budgeting, expense tracking, and calculation tools.',
  },
  {
    id: 'cat-health',
    name: 'Health',
    slug: 'health',
    description: 'Wellness utilities focused on physical comfort and healthy daily habits.',
  },
  {
    id: 'cat-utility',
    name: 'Utility',
    slug: 'utility',
    description: 'Lightweight Android utilities for everyday device and file management.',
  },
  {
    id: 'cat-business',
    name: 'Business',
    slug: 'business',
    description: 'Professional tools tailored for small teams, freelancing, and operations.',
  },
  {
    id: 'cat-tools',
    name: 'Tools',
    slug: 'tools',
    description: 'Focused single-purpose utilities engineered for fast mobile execution.',
  },
];

function createLocalSqliteClient(dbPath: string): DbClient {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  return {
    async execute(sql, params = []) {
      const stmt = db.prepare(sql);
      const upper = sql.trim().toUpperCase();
      if (upper.startsWith('SELECT') || upper.startsWith('PRAGMA')) {
        const rows = stmt.all(...params) as DbRow[];
        return { rows, changes: 0 };
      }
      const res = stmt.run(...params);
      return { rows: [], changes: Number(res.changes ?? 0) };
    },
    async execScript(sql) {
      db.exec(sql);
    },
    async get<T extends DbRow = DbRow>(sql: string, params: SqlParam[] = []) {
      const stmt = db.prepare(sql);
      return stmt.get(...params) as T | undefined;
    },
    async all<T extends DbRow = DbRow>(sql: string, params: SqlParam[] = []) {
      const stmt = db.prepare(sql);
      return stmt.all(...params) as T[];
    },
  };
}

function tursoValue(v: SqlParam) {
  if (v === null) return { type: 'null' };
  if (typeof v === 'number') {
    return Number.isInteger(v)
      ? { type: 'integer', value: String(v) }
      : { type: 'float', value: v };
  }
  return { type: 'text', value: String(v) };
}

function parseTursoCell(cell: { type: string; value?: string | number | null }) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  return cell.value ?? null;
}

function createTursoHttpClient(url: string, token: string): DbClient {
  const httpBase = url.replace(/^libsql:\/\//i, 'https://').replace(/\/$/, '');

  async function runPipeline(
    requests: Array<{ type: 'execute'; stmt: { sql: string; args?: unknown[] } } | { type: 'close' }>,
  ) {
    const response = await fetch(`${httpBase}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Turso HTTP error (${response.status}): ${text}`);
    }
    return response.json() as Promise<{
      results: Array<{
        type: string;
        error?: { message: string };
        response?: {
          result?: {
            cols: Array<{ name: string }>;
            rows: Array<Array<{ type: string; value?: string | number | null }>>;
            affected_row_count?: number;
          };
        };
      }>;
    }>;
  }

  return {
    async execute(sql, params = []) {
      const data = await runPipeline([
        { type: 'execute', stmt: { sql, args: params.map(tursoValue) } },
        { type: 'close' },
      ]);
      const first = data.results[0];
      if (first.type === 'error' || first.error) {
        throw new Error(first.error?.message || 'Turso SQL execution failed');
      }
      const res = first.response?.result;
      const cols = res?.cols ?? [];
      const rows = (res?.rows ?? []).map((rawRow) => {
        const obj: DbRow = {};
        cols.forEach((c, idx) => {
          obj[c.name] = parseTursoCell(rawRow[idx]);
        });
        return obj;
      });
      return { rows, changes: res?.affected_row_count ?? 0 };
    },
    async execScript(sql) {
      const statements = sql
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      if (statements.length === 0) return;
      const reqs = [
        ...statements.map((stmtSql) => ({
          type: 'execute' as const,
          stmt: { sql: stmtSql },
        })),
        { type: 'close' as const },
      ];
      const data = await runPipeline(reqs);
      for (const r of data.results) {
        if (r.type === 'error' || r.error) {
          throw new Error(r.error?.message || 'Turso schema script failed');
        }
      }
    },
    async get<T extends DbRow = DbRow>(sql: string, params: SqlParam[] = []) {
      const res = await this.execute(sql, params);
      return res.rows[0] as T | undefined;
    },
    async all<T extends DbRow = DbRow>(sql: string, params: SqlParam[] = []) {
      const res = await this.execute(sql, params);
      return res.rows as T[];
    },
  };
}

let cachedClient: DbClient | null = null;
let initPromise: Promise<void> | null = null;

export function getDbClient(): DbClient {
  if (cachedClient) return cachedClient;
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl && tursoToken) {
    cachedClient = createTursoHttpClient(tursoUrl, tursoToken);
  } else {
    const dbPath =
      process.env.SQLITE_DB_PATH?.trim() ||
      path.resolve(process.cwd(), 'data', 'apphub.db');
    cachedClient = createLocalSqliteClient(dbPath);
  }
  return cachedClient;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' REFERENCES roles(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  logo TEXT NOT NULL DEFAULT '',
  screenshots_json TEXT NOT NULL DEFAULT '[]',
  category_id TEXT NOT NULL REFERENCES categories(id),
  version TEXT NOT NULL,
  apk_size TEXT NOT NULL,
  package_id TEXT NOT NULL,
  minimum_android_version TEXT NOT NULL DEFAULT '',
  compatibility TEXT NOT NULL DEFAULT '',
  apk_download_url TEXT NOT NULL DEFAULT '',
  github_release_url TEXT NOT NULL DEFAULT '',
  generated_app_url TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT 'Android',
  download_button_text TEXT NOT NULL DEFAULT 'Download APK',
  installation_instructions_json TEXT NOT NULL DEFAULT '[]',
  features_json TEXT NOT NULL DEFAULT '[]',
  whats_new_json TEXT NOT NULL DEFAULT '[]',
  privacy_url TEXT NOT NULL DEFAULT '/privacy',
  privacy_summary TEXT NOT NULL DEFAULT '',
  faq_json TEXT NOT NULL DEFAULT '[]',
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  release_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_slug_redirects (
  old_slug TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_versions (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  apk_size TEXT NOT NULL,
  apk_download_url TEXT NOT NULL DEFAULT '',
  release_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, app_id)
);

CREATE TABLE IF NOT EXISTS download_records (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  app_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  app_version TEXT NOT NULL,
  downloaded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS website_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apps_published ON applications(published);
CREATE INDEX IF NOT EXISTS idx_apps_category ON applications(category_id);
CREATE INDEX IF NOT EXISTS idx_slug_redirects_app ON app_slug_redirects(app_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_downloads_user ON download_records(user_id);
CREATE INDEX IF NOT EXISTS idx_downloads_app ON download_records(app_id);
CREATE INDEX IF NOT EXISTS idx_logs_created ON admin_activity_logs(created_at);
`;

export async function ensureDbReady(): Promise<DbClient> {
  const db = getDbClient();
  if (!initPromise) {
    initPromise = (async () => {
      await db.execScript(SCHEMA_SQL);
      const now = new Date().toISOString();

      // Safe schema migrations for existing SQLite / Turso databases
      const cols = await db.all<{ name: string }>(`PRAGMA table_info(applications)`);
      const colNames = new Set(cols.map((c) => String(c.name)));
      if (!colNames.has('platform')) {
        await db.execute(
          `ALTER TABLE applications ADD COLUMN platform TEXT NOT NULL DEFAULT 'Android'`,
        );
      }
      if (!colNames.has('download_button_text')) {
        await db.execute(
          `ALTER TABLE applications ADD COLUMN download_button_text TEXT NOT NULL DEFAULT 'Download APK'`,
        );
      }
      if (!colNames.has('installation_instructions_json')) {
        await db.execute(
          `ALTER TABLE applications ADD COLUMN installation_instructions_json TEXT NOT NULL DEFAULT '[]'`,
        );
      }
      if (!colNames.has('generated_app_url')) {
        await db.execute(
          `ALTER TABLE applications ADD COLUMN generated_app_url TEXT NOT NULL DEFAULT ''`,
        );
      }

      await db.execute(
        `INSERT OR IGNORE INTO roles (id, name, description) VALUES (?, ?, ?)`,
        ['admin', 'Administrator', 'Full platform management and publishing control'],
      );
      await db.execute(
        `INSERT OR IGNORE INTO roles (id, name, description) VALUES (?, ?, ?)`,
        ['user', 'Registered User', 'Standard user with favorites and download history'],
      );

      await db.execute(
        `INSERT OR IGNORE INTO website_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        ['siteName', 'Asif AppHub', now],
      );
      await db.execute(
        `INSERT OR IGNORE INTO website_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        ['tagline', 'Discover. Download. Enjoy.', now],
      );
      const defaultDomain =
        process.env.PUBLIC_SITE_URL?.trim().replace(/\/+$/, '') ||
        (process.env.URL && !process.env.URL.includes('deploy-preview')
          ? process.env.URL.trim().replace(/\/+$/, '')
          : '') ||
        'https://asifapphub.netlify.app';
      await db.execute(
        `INSERT OR IGNORE INTO website_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        ['publicDomain', defaultDomain, now],
      );

      for (const cat of DEFAULT_CATEGORIES) {
        await db.execute(
          `INSERT OR IGNORE INTO categories (id, name, slug, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [cat.id, cat.name, cat.slug, cat.description, now, now],
        );
      }

      const appCountRow = await db.get<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM applications`,
      );
      if (!appCountRow || Number(appCountRow.cnt) === 0) {
        const eyecareFeatures = [
          'Eye care support tailored for everyday Android screen use',
          'Screen time management support for healthier viewing routines',
          'Compact Android APK package (~5.57 MB)',
          'Package identifier: com.eyecare.twenty',
        ];
        const eyecareWhatsNew = [
          {
            version: '1.0.0',
            date: 'Initial Release',
            notes: [
              'Initial v1.0.0 Android application release.',
              'Package ID com.eyecare.twenty (~5.57 MB).',
            ],
          },
        ];
        const eyecareFaq = [
          {
            question: 'Why is the download currently unavailable?',
            answer:
              'Asif AppHub only activates direct APK downloads after the exact APK asset URL has been verified and published by the administrator.',
          },
          {
            question: 'How do I install an Android APK once available?',
            answer:
              'Download the verified APK file on your Android device, open it from your Downloads folder, allow installation from your browser or file manager if prompted, and confirm the package details.',
          },
          {
            question: 'What is the package identifier for EyeCare 20:20?',
            answer:
              'The Android package ID is com.eyecare.twenty (version 1.0.0, approximately 5.57 MB).',
          },
        ];

        await db.execute(
          `INSERT INTO applications (
            id, slug, name, short_description, full_description, logo, screenshots_json,
            category_id, version, apk_size, package_id, minimum_android_version, compatibility,
            apk_download_url, github_release_url, generated_app_url, features_json, whats_new_json,
            privacy_url, privacy_summary, faq_json, published, featured, release_date,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'eyecare-2020',
            'eyecare',
            'EyeCare 20:20',
            'An Android eye care and screen time management application.',
            'EyeCare 20:20 is an Android eye care and screen time management application designed to help Android users stay mindful of prolonged screen exposure and maintain healthier daily viewing habits.',
            '/src/assets/images/eyecare_app_icon_1796788692532.jpg',
            '[]',
            'cat-health-productivity',
            '1.0.0',
            '5.57 MB',
            'com.eyecare.twenty',
            'Android (check release manifest)',
            'Android smartphones & tablets',
            '',
            'https://github.com/zevnoradigitalx-art/-/releases/tag/v1.0.0',
            `${defaultDomain}/apps/eyecare`,
            JSON.stringify(eyecareFeatures),
            JSON.stringify(eyecareWhatsNew),
            '/privacy',
            'EyeCare 20:20 runs as a standalone Android application. Review the platform privacy policy and device permission prompts before installing.',
            JSON.stringify(eyecareFaq),
            1,
            1,
            'v1.0.0',
            now,
            now,
          ],
        );

        await db.execute(
          `INSERT INTO app_versions (id, app_id, version, apk_size, apk_download_url, release_notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            'ver-eyecare-1-0-0',
            'eyecare-2020',
            '1.0.0',
            '5.57 MB',
            '',
            'Initial v1.0.0 release.',
            now,
          ],
        );

        await db.execute(
          `INSERT OR IGNORE INTO app_slug_redirects (old_slug, app_id, created_at) VALUES (?, ?, ?)`,
          ['eyecare-2020', 'eyecare-2020', now],
        );
      }
    })();
  }
  await initPromise;
  return db;
}
