import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { verifyFirebaseIdToken } from '@/lib/verifyIdToken';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

function token(payload: Record<string, unknown>, kid = 'k1') {
  const head = `${b64({ alg: 'RS256', kid, typ: 'JWT' })}.${b64(payload)}`;
  return `${head}.${createSign('RSA-SHA256').update(head).sign(privateKey).toString('base64url')}`;
}

test('Firebase ID tokens: signature, project, expiry and user are all checked', async () => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ k1: pem }), { headers: { 'cache-control': 'public, max-age=600' } })) as typeof fetch;
  const now = Math.floor(Date.now() / 1000);
  const good = { aud: 'proj', iss: 'https://securetoken.google.com/proj', sub: 'user1', iat: now - 10, exp: now + 3000 };
  assert.equal(await verifyFirebaseIdToken(token(good), 'proj'), 'user1');
  assert.equal(await verifyFirebaseIdToken(token(good), 'other'), null);
  assert.equal(await verifyFirebaseIdToken(token({ ...good, exp: now - 1000 }), 'proj'), null);
  assert.equal(await verifyFirebaseIdToken(token(good, 'k2'), 'proj'), null);
  const [h, , s] = token(good).split('.');
  assert.equal(await verifyFirebaseIdToken(`${h}.${b64({ ...good, sub: 'admin' })}.${s}`, 'proj'), null);
  assert.equal(await verifyFirebaseIdToken('nonsense', 'proj'), null);
});
