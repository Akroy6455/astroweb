import type { User } from 'firebase/auth';

/**
 * Whether this user may see the admin pages: true when their sign-in carries
 * the `admin: true` custom claim (set with scripts/set-admin-claim.mjs).
 * This only controls what the page shows: the Firestore rules are what
 * actually protect the data.
 */
export async function isAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  try {
    let token = await user.getIdTokenResult();
    if (token.claims.admin !== true) {
      // The cached token can be up to an hour old and predate the claim,
      // so fetch a fresh one before saying no. Firestore then uses it too.
      token = await user.getIdTokenResult(true);
    }
    return token.claims.admin === true;
  } catch (err) {
    console.error('Could not read sign-in token:', err);
    return false;
  }
}
