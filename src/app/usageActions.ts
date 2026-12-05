'use server';

// Counts signed-in people for the admin Usage page. The browser sends its Firebase ID token; the
// server checks it, so only a real signed-in account is counted, once a day (plus each sign-in).

import { recordHumanActivity } from '@/lib/usage';
import { verifyFirebaseIdToken } from '@/lib/verifyIdToken';

export async function recordSignedInAction(idToken: string, signedInNow: boolean): Promise<void> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (typeof idToken !== 'string' || idToken.length > 5000 || !projectId) return;
  const uid = await verifyFirebaseIdToken(idToken, projectId);
  if (uid) await recordHumanActivity(uid, signedInNow === true);
}
