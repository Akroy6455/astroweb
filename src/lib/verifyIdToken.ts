// Checks a Firebase ID token without firebase-admin/auth (its jwks-rsa -> jose chain fails to load
// on Vercel's Node runtime). This is Firebase's documented manual check: an RS256 JWT signed by one
// of Google's securetoken certificates, for this project, not expired, with a user ID.

import 'server-only';
import { createVerify } from 'node:crypto';

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certs: { keys: Record<string, string>; until: number } | null = null;

async function googleCerts(): Promise<Record<string, string>> {
  if (certs && certs.until > Date.now()) return certs.keys;
  const res = await fetch(CERTS_URL);
  if (!res.ok) throw new Error(`certificates: HTTP ${res.status}`);
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  certs = { keys: (await res.json()) as Record<string, string>, until: Date.now() + maxAge * 1000 };
  return certs.keys;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/** The user ID in a valid ID token for `projectId`, or null. */
export async function verifyFirebaseIdToken(token: string, projectId: string): Promise<string | null> {
  try {
    const [h, p, sig] = token.split('.');
    if (!h || !p || !sig) return null;
    const header = decode(h);
    const payload = decode(p);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
    if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp < now - 60) return null;
    if (typeof payload.iat !== 'number' || payload.iat > now + 300) return null;
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
    const cert = (await googleCerts())[header.kid];
    if (!cert) return null;
    const ok = createVerify('RSA-SHA256').update(`${h}.${p}`).verify(cert, Buffer.from(sig, 'base64url'));
    return ok ? payload.sub : null;
  } catch {
    return null;
  }
}
