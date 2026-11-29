// Blog reads and writes for the admin editor (browser SDK, signed in as an
// admin; Firestore rules only let admins write posts). Public pages read posts
// through src/lib/serverBlog.ts, which leaves out drafts.

import { collection, doc, getDoc, getDocs, runTransaction, setDoc, writeBatch } from 'firebase/firestore';
import { DateTime } from 'luxon';
import { db } from '@/lib/firebaseClient';

export type AdminPost = {
  slug: string;
  title: string;
  description: string;
  content: string;
  /** Publish date shown on the post (yyyy-MM-dd). */
  date: string;
  /** Last saved in the editor (yyyy-MM-dd). */
  updatedAt?: string;
  /** false = draft. Posts saved before drafts existed have no field: published. */
  published: boolean;
  likes: number;
};

export type PostFields = Pick<AdminPost, 'title' | 'description' | 'content' | 'date' | 'published'>;

/** Lowercase letters, digits and single hyphens, e.g. "saturn-transit-2026". */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '') // "Saturn's" -> "saturns"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

export function today(): string {
  return DateTime.now().toFormat('yyyy-MM-dd');
}

function toAdminPost(slug: string, data: Record<string, unknown>): AdminPost | null {
  // Docs holding only a like counter (no title) aren't posts.
  if (typeof data.title !== 'string' || !data.title) return null;
  return {
    slug,
    title: data.title,
    description: typeof data.description === 'string' ? data.description : '',
    content: typeof data.content === 'string' ? data.content : '',
    date: typeof data.date === 'string' ? data.date : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    published: data.published !== false,
    likes: typeof data.likes === 'number' ? data.likes : 0,
  };
}

/** All posts, drafts included, newest first. */
export async function listAllPosts(): Promise<AdminPost[]> {
  const snap = await getDocs(collection(db, 'blogs'));
  return snap.docs
    .map((d) => toAdminPost(d.id, d.data()))
    .filter((p): p is AdminPost => p !== null)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export async function getPostForEdit(slug: string): Promise<AdminPost | null> {
  const snap = await getDoc(doc(db, 'blogs', slug));
  return snap.exists() ? toAdminPost(snap.id, snap.data()) : null;
}

export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`A post with the slug "${slug}" already exists. Choose another slug.`);
  }
}

/** Creates a new post. Never overwrites: fails with SlugTakenError if the slug exists. */
export async function createPost(slug: string, fields: PostFields): Promise<void> {
  const ref = doc(db, 'blogs', slug);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists()) throw new SlugTakenError(slug);
    tx.set(ref, { ...fields, updatedAt: today(), likes: 0 });
  });
}

/** Saves edits. Merges, so the like counter (updated by readers) is never overwritten. */
export async function updatePost(slug: string, fields: PostFields): Promise<void> {
  await setDoc(doc(db, 'blogs', slug), { ...fields, updatedAt: today() }, { merge: true });
}

/** Deletes a post and its like records (blogs/{slug}/likes/{uid}). */
export async function deletePost(slug: string): Promise<void> {
  const likes = await getDocs(collection(db, 'blogs', slug, 'likes'));
  // A batch holds up to 500 writes; keep one slot for the post itself.
  const refs = likes.docs.map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'blogs', slug));
  await batch.commit();
}
