// Gives Firebase accounts the `admin: true` custom claim used by
// firestore.rules and src/lib/admin.ts.
//
// Usage (PowerShell), from the astro-web folder:
//   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\service-account.json"
//   node scripts/set-admin-claim.mjs you@example.com other@example.com
//   node scripts/set-admin-claim.mjs --remove someone@example.com
//
// The service-account key comes from Firebase Console > Project settings >
// Service accounts > Generate new private key. Keep it outside this repo.
// Each account picks up the change the next time it signs in (or within an hour).

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const emails = args.filter((a) => a !== '--remove');

if (emails.length === 0) {
  console.error('Usage: node scripts/set-admin-claim.mjs [--remove] <email> [email...]');
  process.exit(1);
}
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to your service-account JSON file first.');
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: 'project-astro-91620' });
const auth = getAuth();

let failed = false;
for (const email of emails) {
  try {
    const user = await auth.getUserByEmail(email);
    const claims = { ...(user.customClaims || {}) };
    if (remove) delete claims.admin;
    else claims.admin = true;
    await auth.setCustomUserClaims(user.uid, claims);
    const check = await auth.getUser(user.uid);
    console.log(`${email}: admin = ${check.customClaims?.admin === true}`);
  } catch (err) {
    failed = true;
    console.error(`${email}: ${err.code || ''} ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
