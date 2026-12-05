// The Firebase Admin SDK for server code (blog reads, usage counters).
// Don't import firebase-admin/auth: it fails to load on Vercel (see src/lib/verifyIdToken.ts).
//
// Needs FIREBASE_SERVICE_ACCOUNT_KEY: the service-account JSON, ideally base64-encoded so it is
// one plain line. The Admin SDK isn't subject to App Check or security rules. Without the env var
// (or with a broken one) every getter returns null and callers fall back or skip.

import 'server-only';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

const SERVER_APP = 'server-reads';
let adminApp: App | null | undefined;

export function getAdminApp(): App | null {
  if (adminApp !== undefined) return adminApp;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    adminApp = null;
    return adminApp;
  }
  try {
    // Accept the JSON as-is or base64-encoded (one line, safe to paste).
    const trimmed = raw.trim();
    const json = trimmed.startsWith('{') ? trimmed : Buffer.from(trimmed, 'base64').toString('utf8');
    const account = JSON.parse(json);
    adminApp =
      getApps().find((a) => a.name === SERVER_APP) ??
      initializeApp({ credential: cert(account), projectId: account.project_id }, SERVER_APP);
  } catch (err) {
    // Log only the shape of the value, never its contents.
    console.error(
      `FIREBASE_SERVICE_ACCOUNT_KEY is set but invalid (length ${raw.length}, ` +
        `starts with "{": ${raw.trim().startsWith('{')}):`,
      err instanceof Error ? err.message : err,
    );
    adminApp = null;
  }
  return adminApp;
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}
