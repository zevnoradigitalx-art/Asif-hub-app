import crypto from 'node:crypto';
import { isValidEmail } from './security.ts';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 60 ? parsed : 3600;
}

async function fetchFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const response = await fetch(FIREBASE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Unable to retrieve Firebase public signing keys (${response.status}).`);
  }

  const certs = (await response.json()) as Record<string, string>;
  const maxAge = parseMaxAgeSeconds(response.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAt: now + maxAge * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string,
): Promise<VerifiedFirebaseToken> {
  const trimmedToken = idToken.trim();
  const projectId = expectedProjectId.trim();
  if (!projectId) {
    throw new Error(
      'Server Firebase projectId is not configured (set VITE_FIREBASE_PROJECT_ID or FIREBASE_PROJECT_ID).',
    );
  }

  const parts = trimmedToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: unknown; kid?: unknown };
  let payload: Record<string, unknown>;
  try {
    header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerB64);
    payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);
  } catch {
    throw new Error('Malformed Firebase ID token.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported Firebase ID token signing algorithm or missing key ID.');
  }

  let certs = await fetchFirebasePublicCerts(false);
  let pem = certs[header.kid];
  if (!pem) {
    certs = await fetchFirebasePublicCerts(true);
    pem = certs[header.kid];
  }
  if (!pem) {
    throw new Error('Firebase ID token signing key could not be verified.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureValid = verifier.verify(pem, Buffer.from(signatureB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;
  const aud = typeof payload.aud === 'string' ? payload.aud : '';
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = Boolean(payload.email_verified);
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';

  if (aud !== projectId) {
    throw new Error(
      `Firebase project mismatch: token audience "${aud}" does not match configured project "${projectId}".`,
    );
  }
  if (iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid Firebase ID token issuer.');
  }
  if (!sub || sub.length > 128) {
    throw new Error('Firebase ID token is missing a valid subject UID.');
  }
  if (exp <= nowSec - 30) {
    throw new Error('Firebase ID token has expired. Please sign in again.');
  }
  if (iat > nowSec + 300 || authTime > nowSec + 300) {
    throw new Error('Firebase ID token timestamps are invalid.');
  }
  if (!email || !isValidEmail(email)) {
    throw new Error('Firebase account is missing a valid email address.');
  }

  return {
    uid: sub,
    email,
    emailVerified,
    name,
  };
}
