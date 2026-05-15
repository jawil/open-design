#!/usr/bin/env node
/**
 * Pre-build the React-component preview runtime bundle.
 *
 * Runs as a `predev` / `prebuild` hook for apps/web. Bundles
 * `src/preview-runtime/entry.ts` into `public/preview-runtime.js` and
 * copies `@babel/standalone/babel.js` to `public/preview-babel.js` so
 * the React-artifact preview iframe can load both as static files.
 *
 * The output files are gitignored — they are regenerated on every
 * dev/build start. CI reproduces them deterministically from the
 * committed entry.ts + lockfile pin.
 *
 * Why pre-build vs runtime route handler:
 *   - apps/web defaults to `output: 'export'` (static), and route
 *     handlers can't generate dynamic content there.
 *   - Bundling esbuild into Next.js's serverless route also forces
 *     `serverExternalPackages` config edits because esbuild ships a
 *     Rust/Go binary the bundler chokes on.
 *   - Static assets work in every Next.js output mode.
 */
import { build } from 'esbuild';
import { access, copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(SCRIPT_DIR, '..');
const ENTRY = resolve(WEB_ROOT, 'src/preview-runtime/entry.ts');
const RUNTIME_OUT = resolve(WEB_ROOT, 'public/preview-runtime.js');
const BABEL_OUT = resolve(WEB_ROOT, 'public/preview-babel.js');

// Mirror copies into apps/web/out/ so the daemon-served frontend
// (which serves apps/web/out/ as STATIC_DIR) finds the bundle too.
// Skipped silently when out/ doesn't exist (no `next build` yet).
const RUNTIME_OUT_MIRROR = resolve(WEB_ROOT, 'out/preview-runtime.js');
const BABEL_OUT_MIRROR = resolve(WEB_ROOT, 'out/preview-babel.js');

async function bundleRuntime() {
  const startedAt = Date.now();
  await build({
    entryPoints: [ENTRY],
    outfile: RUNTIME_OUT,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    // Force browser export condition + main field so esbuild picks
    // browser-shim entry points instead of Node ones.
    mainFields: ['browser', 'module', 'main'],
    conditions: ['browser', 'import', 'default'],
    // antd-style → @emotion/server pulls in node-only deps for SSR.
    // Alias to a no-op stub; the SSR code paths are guarded by
    // `typeof window === 'undefined'` upstream and never execute.
    alias: {
      '@emotion/server': resolve(SCRIPT_DIR, 'preview-runtime-shims/emotion-server.cjs'),
      '@emotion/server/create-instance': resolve(
        SCRIPT_DIR,
        'preview-runtime-shims/emotion-server.cjs',
      ),
    },
    define: {
      // Production React drops all dev-only warning paths and shrinks
      // the bundle. The preview iframe is sandbox-null; React DevTools
      // wouldn't reach it anyway.
      'process.env.NODE_ENV': '"production"',
    },
    logLevel: 'info',
  });
  console.log(`preview-runtime bundled in ${Date.now() - startedAt}ms`);
}

async function copyBabel() {
  // `@babel/standalone` ships a pre-built UMD at `babel.js`. Re-bundling
  // through esbuild fails because its own deps reach Node built-ins
  // under paths esbuild can't DCE in browser mode. Copying the
  // pre-built file sidesteps the problem and keeps the version
  // locked via package.json instead of an unpinned CDN.
  const require = createRequire(import.meta.url);
  const babelMain = require.resolve('@babel/standalone');
  const candidate = resolve(dirname(babelMain), 'babel.js');
  await copyFile(candidate, BABEL_OUT);
  console.log(`preview-babel copied: ${candidate} → ${BABEL_OUT}`);
}

async function dirExists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function mirrorToOut() {
  const outDir = resolve(WEB_ROOT, 'out');
  if (!(await dirExists(outDir))) return;
  await Promise.all([
    copyFile(RUNTIME_OUT, RUNTIME_OUT_MIRROR),
    copyFile(BABEL_OUT, BABEL_OUT_MIRROR),
  ]);
  console.log(`preview-runtime mirrored to ${outDir}`);
}

async function main() {
  await mkdir(dirname(RUNTIME_OUT), { recursive: true });
  await Promise.all([bundleRuntime(), copyBabel()]);
  await mirrorToOut();
}

main().catch((err) => {
  console.error('preview-runtime build failed:', err);
  process.exit(1);
});
