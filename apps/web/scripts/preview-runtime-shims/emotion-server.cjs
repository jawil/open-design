/**
 * Browser-side stub for `@emotion/server`.
 *
 * `antd-style` (a transitive of antd 5 / otakus) imports
 * `@emotion/server` for SSR critical-CSS extraction. Its sub-deps
 * (`html-tokenize`, `multipipe`, `readable-stream`) reach for Node
 * built-ins (`stream`, `events`) at module-init time, which esbuild
 * cannot resolve when targeting the browser.
 *
 * The build script aliases `@emotion/server` to this file. The SSR
 * code paths upstream are guarded by `typeof window === 'undefined'`
 * and never fire in the iframe — this stub exists only to satisfy
 * the bundler's resolver, not to actually do anything at runtime.
 */
const noopExtract = () => ({ html: '', ids: [], css: '' });

const createInstance = () => ({
  extractCritical: noopExtract,
  extractCriticalToChunks: () => ({ html: '', styles: [] }),
  renderStylesToString: (input) => input,
  renderStylesToNodeStream: () => null,
});

const stub = {
  extractCritical: noopExtract,
  extractCriticalToChunks: () => ({ html: '', styles: [] }),
  renderStylesToString: (input) => input,
  renderStylesToNodeStream: () => null,
  createInstance,
  default: createInstance,
};

module.exports = stub;
module.exports.default = stub;
