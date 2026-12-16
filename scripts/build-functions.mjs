// Bundles every Base44 backend function (base44/functions/*/entry.ts) into a
// CommonJS module the desktop app can run locally in its main process.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'base44', 'functions');
const outDir = path.join(root, 'electron', 'build', 'functions');

const shims = {
  sdk: path.join(root, 'electron', 'shims', 'base44-sdk.cjs'),
  runtime: path.join(root, 'electron', 'shims', 'base44-runtime.cjs'),
};

const base44Shims = {
  name: 'base44-shims',
  setup(b) {
    b.onResolve({ filter: /^npm:@base44\/sdk(@.*)?$/ }, () => ({ path: shims.sdk }));
    b.onResolve({ filter: /^base44:runtime$/ }, () => ({ path: shims.runtime }));
    b.onResolve({ filter: /^(npm|jsr|https?):/ }, (args) => ({
      errors: [{ text: `Unsupported remote import in a backend function: ${args.path}` }],
    }));
  },
};

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const names = fs.readdirSync(srcDir).filter((n) => fs.existsSync(path.join(srcDir, n, 'entry.ts')));
for (const name of names) {
  await build({
    entryPoints: [path.join(srcDir, name, 'entry.ts')],
    outfile: path.join(outDir, `${name}.cjs`),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    logLevel: 'warning',
    plugins: [base44Shims],
  });
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(names, null, 2));
console.log(`Bundled ${names.length} backend functions into ${path.relative(root, outDir)}`);
