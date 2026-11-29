import type { User } from 'firebase/auth';

// Temporary fallback while the `admin` custom claim rolls out (see
// scripts/set-admin-claim.mjs). Remove this list, and the matching one in
// firestore.rules, once both admins' sign-ins carry the claim.
const FALLBACK_ADMIN_EMAILS = ['adarsh6455@gmail.com', 'akroy6455@gmail.com'];

/**
 * Whether this user may see the admin pages. This only controls what the
 * page shows: the Firestore rules are what actually protect the data.
 */
export async function isAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult();
    if (token.claims.admin === true) return true;
  } catch (err) {
    console.error('Could not read sign-in token:', err);
  }
  return user.emailVerified && !!user.email && FALLBACK_ADMIN_EMAILS.includes(user.email);
}
