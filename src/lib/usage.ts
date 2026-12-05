// Counts requests into the daily usage docs (stats/usage_YYYY-MM-DD, see src/lib/usageStats.ts).
// Writes happen after the response is sent (next/server after), so counting never slows a request
// or makes it fail. Without a working Admin SDK key nothing is counted and the reason is logged once.

import 'server-only';
import { after } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { eventCounts, usageDay, usageDocId, type UsageEvent } from '@/lib/usageStats';

let warned = false;
function warnOnce(err: unknown) {
  if (warned) return;
  warned = true;
  // A read-only service account gives PERMISSION_DENIED here: it needs the "Cloud Datastore User" role.
  console.error('Usage counters could not be written:', err instanceof Error ? err.message : err);
}

type Counts = { [key: string]: number | Counts | undefined };

/** Plain counts -> Firestore increments, dropping zeros and empty maps. Null when nothing is left. */
function increments(counts: Counts): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(counts)) {
    if (typeof v === 'number') {
      if (v) out[k] = FieldValue.increment(v);
    } else if (v) {
      const inner = increments(v);
      if (inner) out[k] = inner;
    }
  }
  return Object.keys(out).length ? out : null;
}

async function addToDay(counts: Counts, day = usageDay()): Promise<void> {
  const db = getAdminDb();
  const data = increments(counts);
  if (!db || !data) return;
  try {
    await db.collection('stats').doc(usageDocId(day)).set({ date: day, ...data }, { merge: true });
  } catch (err) {
    warnOnce(err);
  }
}

/** Count a request once the response has gone out. Call it inside a route handler or server action. */
export function recordUsage(event: UsageEvent): void {
  const counts = eventCounts(event) as Counts;
  try {
    after(() => addToDay(counts));
  } catch {
    // Outside a request (tests, scripts): write straight away, without waiting.
    void addToDay(counts);
  }
}

/**
 * A signed-in person used the site: counted once per person per day in humans.active, and every
 * fresh sign-in in humans.signIns. The person's day marker lives on their users/{uid} doc.
 */
export async function recordHumanActivity(uid: string, signedInNow: boolean): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const day = usageDay();
  try {
    const firstToday = await db.runTransaction(async (tx) => {
      const userRef = db.collection('users').doc(uid);
      const snap = await tx.get(userRef);
      if (snap.get('usageDay') === day) return false;
      tx.set(userRef, { usageDay: day }, { merge: true });
      return true;
    });
    await addToDay({ humans: { active: firstToday ? 1 : 0, signIns: signedInNow ? 1 : 0 } }, day);
  } catch (err) {
    warnOnce(err);
  }
}
