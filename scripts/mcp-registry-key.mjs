// Creates the Ed25519 key that proves to the MCP Registry that you own
// taranirnay.com (DNS verification). See ai/mcp-registry/README.md.
//
//   node scripts/mcp-registry-key.mjs [path-for-private-key]
//
// The private key (hex) is written to the given path, by default
// %USERPROFILE%\keys\mcp-registry-key.hex. Keep it secret and outside this
// project. The script prints the TXT record to add to the domain's DNS.

import { generateKeyPairSync } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const out = path.resolve(process.argv[2] || path.join(os.homedir(), 'keys', 'mcp-registry-key.hex'));
if (fs.existsSync(out)) {
  console.error(`${out} already exists. Delete it first, or pass another path.`);
  process.exit(1);
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const priv = privateKey.export({ format: 'jwk' });
const pub = publicKey.export({ format: 'jwk' });
const privateHex = Buffer.from(priv.d, 'base64url').toString('hex');
const publicB64 = Buffer.from(pub.x, 'base64url').toString('base64');

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, privateHex + '\n', { mode: 0o600 });

console.log(`Private key saved to: ${out}  (keep it secret)`);
console.log('');
console.log('Add this TXT record at the root (@) of taranirnay.com:');
console.log(`v=MCPv1; k=ed25519; p=${publicB64}`);
