// Blog reads for server code (pages, sitemap).
//
// With FIREBASE_SERVICE_ACCOUNT_KEY set (the service-account JSON, ideally
// base64-encoded so it is one plain line), reads go through the Admin SDK. The
// Admin SDK isn't subject to App Check or security rules, so these reads keep
// working once App Check is enforced for Firestore. Without the env var it
// falls back to the browser SDK, which works until enforcement is turned on.

import 'server-only';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export type BlogPost = {
  slug: string;
  title: string;
  description?: string;
  date?: string;
  /** Last edit (yyyy-MM-dd), set by the admin editor. */
  updatedAt?: string;
  content?: string;
  likes?: number;
};

const SERVER_APP = 'server-reads';
let adminDb: Firestore | null | undefined;

function getAdminDb(): Firestore | null {
  if (adminDb !== undefined) return adminDb;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    adminDb = null;
    return adminDb;
  }
  try {
    // Accept the JSON as-is or base64-encoded (one line, safe to paste).
    const trimmed = raw.trim();
    const json = trimmed.startsWith('{') ? trimmed : Buffer.from(trimmed, 'base64').toString('utf8');
    const account = JSON.parse(json);
    const app =
      getApps().find((a) => a.name === SERVER_APP) ??
      initializeApp({ credential: cert(account), projectId: account.project_id }, SERVER_APP);
    adminDb = getFirestore(app);
  } catch (err) {
    // Log only the shape of the value, never its contents.
    console.error(
      `FIREBASE_SERVICE_ACCOUNT_KEY is set but invalid (length ${raw.length}, ` +
        `starts with "{": ${raw.trim().startsWith('{')}):`,
      err instanceof Error ? err.message : err,
    );
    adminDb = null;
  }
  return adminDb;
}

/**
 * Keep only published posts. Drafts (published: false) and docs holding just a
 * like counter are left out. Posts saved before drafts existed have no
 * `published` field and count as published.
 */
function toPost(slug: string, data: Record<string, unknown> | undefined): BlogPost | null {
  if (!data || typeof data.title !== 'string' || !data.title) return null;
  if (data.published === false) return null;
  return {
    slug,
    title: data.title,
    description: typeof data.description === 'string' ? data.description : undefined,
    date: typeof data.date === 'string' ? data.date : undefined,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    content: typeof data.content === 'string' ? data.content : undefined,
    likes: typeof data.likes === 'number' ? data.likes : undefined,
  };
}

async function clientDb() {
  const [{ db }, firestore] = await Promise.all([import('@/lib/firebaseClient'), import('firebase/firestore')]);
  return { db, ...firestore };
}

/** Published posts, newest first. */
export async function listBlogPosts(): Promise<BlogPost[]> {
  try {
    const admin = getAdminDb();
    if (admin) {
      const snap = await admin.collection('blogs').orderBy('date', 'desc').get();
      return snap.docs.map((d) => toPost(d.id, d.data())).filter((p): p is BlogPost => p !== null);
    }
    const { db, collection, getDocs, orderBy, query } = await clientDb();
    const snap = await getDocs(query(collection(db, 'blogs'), orderBy('date', 'desc')));
    return snap.docs.map((d) => toPost(d.id, d.data())).filter((p): p is BlogPost => p !== null);
  } catch (err) {
    console.error('Error fetching blog posts:', err);
    return [];
  }
}

export async function getBlogPost(slug: string): Promise<BlogPost | null> {
  try {
    const admin = getAdminDb();
    if (admin) {
      const snap = await admin.collection('blogs').doc(slug).get();
      return toPost(snap.id, snap.data());
    }
    const { db, doc, getDoc } = await clientDb();
    const snap = await getDoc(doc(db, 'blogs', slug));
    return toPost(snap.id, snap.data());
  } catch (err) {
    console.error(`Error fetching blog post "${slug}":`, err);
    return null;
  }
}
