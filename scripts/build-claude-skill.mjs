// Packages ai/claude-skill/tara-nirnay into public/downloads/tara-nirnay-claude-skill.zip
// (served at https://taranirnay.com/downloads/tara-nirnay-claude-skill.zip).
// Run after editing SKILL.md:  node scripts/build-claude-skill.mjs

import AdmZip from 'adm-zip';
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const skillDir = path.join(root, 'ai', 'claude-skill', 'tara-nirnay');
const outDir = path.join(root, 'public', 'downloads');
const outFile = path.join(outDir, 'tara-nirnay-claude-skill.zip');

fs.mkdirSync(outDir, { recursive: true });
const zip = new AdmZip();
zip.addLocalFolder(skillDir, 'tara-nirnay');
zip.writeZip(outFile);
console.log(`Wrote ${path.relative(root, outFile)} (${fs.statSync(outFile).size} bytes)`);
