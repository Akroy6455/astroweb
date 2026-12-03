// Lets `node --test` run the TypeScript sources directly (Node 23.6+ strips the
// types itself), without a test framework in node_modules: resolves extensionless
// relative imports and the "@/..." alias to the .ts files, as Next's bundler does.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = null;
    if (specifier.startsWith('@/')) target = path.join(SRC, specifier.slice(2));
    else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
      target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (target && !path.extname(target)) {
      for (const ext of ['.ts', '.tsx', '/index.ts']) {
        if (existsSync(target + ext)) return nextResolve(pathToFileURL(target + ext).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
