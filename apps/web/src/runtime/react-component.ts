import { injectSelectionBridge, injectSnapshotBridge } from './srcdoc';
import { injectReactInspectBridge } from './react-inspect-bridge';

/**
 * React-component artifact preview srcdoc builder.
 *
 * Pipeline:
 *   1. Iframe loads `/preview-babel.js` (a copy of `@babel/standalone/babel.js`,
 *      provides `window.Babel`).
 *   2. Iframe loads `/preview-runtime.js` (built by
 *      `scripts/build-preview-runtime.mjs` from `src/preview-runtime/entry.ts`).
 *      Exposes `window.__odPreviewRuntime` with React, ReactDOM, antd,
 *      antdIcons, dayjs, lodash, and the antd zh_CN/en_US locales — all
 *      taken from apps/web's local node_modules at bundle time.
 *   3. The user's source goes through `prepareReactComponentSource` below,
 *      which rewrites every supported `import` statement to a const-binding
 *      against `window.__odPreviewRuntime.<key>` and fails fast on any
 *      unsupported package path.
 *   4. The rewritten source is handed to `Babel.transform` (`typescript` +
 *      `react` presets) inside the iframe, then `(0, eval)`-ed.
 *   5. A default-export-or-`App` component is mounted into `#root`.
 *
 * Adding a new package requires editing:
 *   - `apps/web/src/preview-runtime/entry.ts` (so esbuild bundles it)
 *   - `KNOWN_IMPORT_SOURCES` below (so user imports get rewritten)
 *   - then `pnpm run build:preview-runtime`.
 *
 * The companion `@otakus/*` mapping below points at the antd/icons
 * keys: those packages live on the company's private npm registry and
 * resolve to antd 5.17 wrappers at build time, so the preview faithfully
 * renders the antd-shared component surface even though the runtime
 * key is `antd` not `otakusDesign`.
 */

interface ReactComponentSrcdocOptions {
  title: string;
  /**
   * Absolute URL of the preview runtime bundle. Required because the
   * iframe is sandboxed and must address external resources by
   * absolute URL. Browser callers pass `${window.location.origin}/preview-runtime.js`.
   */
  runtimeUrl?: string;
  /**
   * Absolute URL of `preview-babel.js`. Loaded BEFORE `runtimeUrl` so
   * the runtime entry's `globalThis.Babel` lookup resolves.
   */
  babelUrl?: string;
  /**
   * Whether to start with comment-board mode active. The host can
   * toggle this at runtime via `postMessage({ type: 'od:comment-mode',
   * enabled, mode })` — this just seeds the initial state.
   */
  initialCommentMode?: boolean;
  /**
   * Whether to start with inspect mode active. Toggle at runtime via
   * `postMessage({ type: 'od:inspect-mode', enabled })`.
   */
  initialInspectMode?: boolean;
}

const DEFAULT_RUNTIME_URL_PATH = '/preview-runtime.js';
const DEFAULT_BABEL_URL_PATH = '/preview-babel.js';

/**
 * Map of supported import sources to the property name on
 * `window.__odPreviewRuntime` that backs them. Adding a package
 * requires updating both this map AND `src/preview-runtime/entry.ts`.
 *
 * `@otakus/design` and `@otakus/icons` live on a private npm registry
 * and aren't bundled by name — they're remapped to antd at build
 * time via the entry's static imports, so the runtime backing is the
 * antd / antdIcons namespace.
 */
const KNOWN_IMPORT_SOURCES = new Map<string, string>([
  ['react', 'React'],
  ['react-dom', 'ReactDOM'],
  ['react-dom/client', 'ReactDOM'],
  ['antd', 'antd'],
  ['antd/locale/zh_CN', 'antdLocaleZhCN'],
  ['antd/locale/en_US', 'antdLocaleEnUS'],
  ['@ant-design/icons', 'antdIcons'],
  ['@otakus/design', 'antd'],
  ['@otakus/icons', 'antdIcons'],
  ['dayjs', 'dayjs'],
  ['lodash', 'lodash'],
]);

const ALLOWED_SIDE_EFFECT_IMPORTS = new Set<string>([
  'dayjs/locale/zh-cn',
  'dayjs/locale/en',
  'antd/dist/reset.css',
  'antd/dist/antd.css',
  'antd/dist/antd.min.css',
]);

const TYPE_ONLY_PATH_PATTERNS: RegExp[] = [
  /^antd\/es\//,
  /^antd\/lib\//,
  /^@otakus\/design\/(es|lib)\//,
];

const LODASH_SUBPATH_RE = /^lodash\/([a-zA-Z][\w$]*)$/;

interface PreparedSource {
  code: string;
  unsupportedImports: string[];
}

export function buildReactComponentSrcdoc(
  source: string,
  {
    title,
    runtimeUrl,
    babelUrl,
    initialCommentMode = false,
    initialInspectMode = false,
  }: ReactComponentSrcdocOptions,
): string {
  const prepared = prepareReactComponentSource(source);
  const safeTitle = escapeHtml(title || 'React component');
  const sourceJson = JSON.stringify(prepared.code);
  const unsupportedJson = JSON.stringify(prepared.unsupportedImports);
  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const resolvedRuntimeUrl =
    runtimeUrl ?? `${origin}${DEFAULT_RUNTIME_URL_PATH}`;
  const resolvedBabelUrl =
    babelUrl ?? `${origin}${DEFAULT_BABEL_URL_PATH}`;
  const safeRuntimeUrl = escapeHtml(resolvedRuntimeUrl);
  const safeBabelUrl = escapeHtml(resolvedBabelUrl);
  const doc = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeTitle}</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      html, body, #root { min-height: 100%; margin: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
        background: #fff;
        color: rgba(0, 0, 0, 0.88);
      }
      #root { min-height: 100vh; }
      .od-react-error {
        margin: 16px;
        padding: 14px 16px;
        border: 1px solid #ffccc7;
        border-radius: 8px;
        background: #fff2f0;
        color: #a8071a;
        font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        white-space: pre-wrap;
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script>
      // Diagnostic harness — installed BEFORE bundle scripts so any
      // <script src> network failure or mid-init throw is captured
      // and surfaced. With allow-same-origin on the iframe sandbox
      // these errors carry full message + stack (no "Script error"
      // cross-origin obfuscation).
      window.__odPreviewLoadErrors = [];
      window.addEventListener('error', function(e) {
        var msg = '';
        if (e.target && e.target.tagName === 'SCRIPT') {
          msg = 'Failed to load: ' + (e.target.src || '<inline>');
        } else if (e.error) {
          msg = (e.error.stack || e.error.message || String(e.error));
        } else if (e.message) {
          msg = e.message + (e.filename ? ' @ ' + e.filename + ':' + e.lineno : '');
        }
        if (msg) window.__odPreviewLoadErrors.push(msg);
      }, true);
      // Forward console.error from the iframe to the parent so the
      // host devtools shows real failures. The parent listens via
      // window.addEventListener('message', ...) — see FileViewer.
      var originalConsoleError = console.error.bind(console);
      console.error = function() {
        try {
          var args = Array.prototype.map.call(arguments, function(a) {
            if (a instanceof Error) return a.stack || a.message;
            try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
          });
          window.parent.postMessage({ type: 'od-preview-console', level: 'error', args: args }, '*');
        } catch (e) { /* swallow */ }
        originalConsoleError.apply(null, arguments);
      };
    </script>
    <script src="${safeBabelUrl}" onerror="window.__odPreviewLoadErrors.push('preview-babel.js failed to load (network).')"></script>
    <script src="${safeRuntimeUrl}" onerror="window.__odPreviewLoadErrors.push('preview-runtime.js failed to load (network).')"></script>
    <script>
      (function(){
        var root = document.getElementById('root');
        function showError(err) {
          root.innerHTML = '';
          var el = document.createElement('pre');
          el.className = 'od-react-error';
          el.textContent = err && (err.stack || err.message) ? (err.stack || err.message) : String(err);
          root.appendChild(el);
        }

        var unsupported = ${unsupportedJson};
        if (unsupported.length > 0) {
          showError(new Error(
            'Unsupported imports for the React preview runtime: ' +
            unsupported.map(function(s){ return JSON.stringify(s); }).join(', ') +
            '.\\nSupported: react, react-dom, antd, antd/locale/{zh_CN,en_US}, ' +
            '@ant-design/icons, @otakus/design, @otakus/icons, dayjs, lodash.\\n' +
            'To add a package: install via pnpm, then update ' +
            'apps/web/src/preview-runtime/entry.ts and the KNOWN_IMPORT_SOURCES ' +
            'map in apps/web/src/runtime/react-component.ts, then run ' +
            'pnpm --filter @open-design/web run build:preview-runtime.'
          ));
          return;
        }

        var captured = window.__odPreviewLoadErrors || [];
        var rt = window.__odPreviewRuntime;

        if (!rt) {
          var detail = captured.length
            ? captured.join('\\n\\n')
            : 'window.__odPreviewRuntime missing AND no script error was captured.';
          showError(new Error('Preview runtime did not initialize.\\n\\n' + detail));
          return;
        }
        if (rt.__error) {
          showError(new Error('Preview runtime crashed during init:\\n\\n' + rt.__error));
          return;
        }
        if (!rt.React || !rt.ReactDOM) {
          showError(new Error(
            'Preview runtime loaded but is incomplete (React/ReactDOM missing).\\n\\n' +
            'Captured: ' + (captured.join('\\n') || '<none>')
          ));
          return;
        }
        var Babel = rt.Babel || window.Babel;
        if (!Babel) {
          showError(new Error('preview-babel.js did not expose window.Babel.'));
          return;
        }

        var compiled;
        try {
          compiled = Babel.transform(${sourceJson}, {
            filename: 'artifact.tsx',
            presets: ['typescript', 'react'],
          }).code;
        } catch (err) {
          showError(err);
          return;
        }
        try {
          (0, eval)(compiled);
          var Component = window.__OpenDesignComponent ||
            (typeof App !== 'undefined' ? App : null) ||
            (typeof Component !== 'undefined' ? Component : null) ||
            (typeof Preview !== 'undefined' ? Preview : null);
          if (!Component) {
            throw new Error('No React component export found. Export a default component or define App, Component, or Preview.');
          }
          rt.ReactDOM.createRoot(root).render(rt.React.createElement(Component));
        } catch (err) {
          showError(err);
        }
      })();
    </script>
  </body>
</html>`;
  // Reuse the HTML preview's bridges so the Draw / Inspect / Comment
  // toolbar buttons (which speak `od:snapshot` / `od:inspect-mode` /
  // `od:comment-mode` postMessages) work identically for React
  // previews. The bridges only ATTACH listeners; the host enables /
  // disables modes at runtime via postMessage.
  // Layer the bridges:
  //   snapshot   — `od:snapshot` for Draw screenshot capture
  //   selection  — `od:inspect-mode` / `od:comment-mode` / `od:comment-target`
  //   react-inspect — `od:react-component-request` / -result, identifies the
  //                   nearest React component above the clicked DOM node so
  //                   the host can show "Button [type='primary']" instead of
  //                   "button.ant-btn.css-mncuj7"
  return injectReactInspectBridge(
    injectSelectionBridge(injectSnapshotBridge(doc), {
      initialCommentMode,
      initialInspectMode,
    }),
  );
}

/**
 * Rewrite the user's import statements to `const … =
 * window.__odPreviewRuntime.<key>;` bindings, strip type-only imports,
 * and collect any unsupported package paths.
 */
export function prepareReactComponentSource(source: string): PreparedSource {
  const rewritten = rewriteImportDeclarations(source);
  const transformed = transformExports(rewritten.code);
  const code = `${transformed.code}
window.__OpenDesignComponent = window.__OpenDesignComponent || (${componentFallbackExpression(transformed.defaultName)});`;
  return { code, unsupportedImports: rewritten.unsupportedImports };
}

interface RewriteResult {
  code: string;
  unsupportedImports: string[];
}

function rewriteImportDeclarations(source: string): RewriteResult {
  const unsupported = new Set<string>();

  let code = source.replace(
    /^[ \t]*import\s+type\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?[ \t]*$/gm,
    '',
  );

  code = code.replace(
    /^[ \t]*import\s+['"]([^'"]+)['"];?[ \t]*$/gm,
    (_match, packageName: string) => {
      if (ALLOWED_SIDE_EFFECT_IMPORTS.has(packageName)) return '';
      if (TYPE_ONLY_PATH_PATTERNS.some((re) => re.test(packageName))) return '';
      unsupported.add(packageName);
      return '';
    },
  );

  code = code.replace(
    /^[ \t]*import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm,
    (_match, clause: string, packageName: string) => {
      if (TYPE_ONLY_PATH_PATTERNS.some((re) => re.test(packageName))) return '';

      const knownKey = KNOWN_IMPORT_SOURCES.get(packageName);
      if (knownKey) {
        return rewriteToRuntime(clause, knownKey);
      }

      const lodashMatch = packageName.match(LODASH_SUBPATH_RE);
      if (lodashMatch) {
        return rewriteLodashSubpath(clause, lodashMatch[1]!);
      }

      unsupported.add(packageName);
      return '';
    },
  );

  return { code, unsupportedImports: [...unsupported] };
}

function rewriteToRuntime(clause: string, runtimeKey: string): string {
  const ref = `window.__odPreviewRuntime.${runtimeKey}`;
  const trimmed = clause.trim();

  const namespaceMatch = trimmed.match(/^\*\s+as\s+([A-Za-z_$][\w$]*)$/);
  if (namespaceMatch) {
    return `const ${namespaceMatch[1]} = ${ref};`;
  }

  const namedMatch = trimmed.match(/\{([\s\S]*)\}/);
  const namedPart = namedMatch?.[1]?.trim() ?? '';
  const defaultPart = trimmed
    .replace(/\{[\s\S]*\}/, '')
    .replace(/,\s*$/, '')
    .trim();

  const lines: string[] = [];
  if (defaultPart) lines.push(`const ${defaultPart} = ${ref};`);
  if (namedPart) {
    const namedBindings = namedPart
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .filter((part) => !part.startsWith('type '))
      .map((part) => part.replace(/\s+as\s+/, ': '))
      .join(', ');
    if (namedBindings) {
      lines.push(`const { ${namedBindings} } = ${ref};`);
    }
  }
  return lines.join('\n');
}

function rewriteLodashSubpath(clause: string, memberName: string): string {
  const trimmed = clause.trim();
  const ref = `window.__odPreviewRuntime.lodash.${memberName}`;

  const namespaceMatch = trimmed.match(/^\*\s+as\s+([A-Za-z_$][\w$]*)$/);
  if (namespaceMatch) {
    return `const ${namespaceMatch[1]} = ${ref};`;
  }

  const defaultPart = trimmed.replace(/\{[\s\S]*\}/, '').replace(/,\s*$/, '').trim();
  if (defaultPart) {
    return `const ${defaultPart} = ${ref};`;
  }
  return '';
}

function transformExports(source: string): { code: string; defaultName: string | null } {
  let defaultName: string | null = null;
  let firstNamedExport: string | null = null;
  let code = source;

  code = code.replace(
    /export\s+default\s+function\s+([A-Za-z_$][\w$]*)?\s*\(/g,
    (_match, name: string | undefined) => {
      defaultName = name || 'OpenDesignComponent';
      return `function ${defaultName}(`;
    },
  );
  code = code.replace(
    /export\s+default\s+class\s+([A-Za-z_$][\w$]*)?\s*/g,
    (_match, name: string | undefined) => {
      defaultName = name || 'OpenDesignComponent';
      return `class ${defaultName} `;
    },
  );
  code = code.replace(
    /export\s+default\s+([A-Za-z_$][\w$]*)\s*;?/g,
    (_match, name: string) => {
      defaultName = name;
      return '';
    },
  );
  code = code.replace(/export\s+default\s+/g, () => {
    defaultName = 'OpenDesignComponent';
    return 'const OpenDesignComponent = ';
  });
  code = code.replace(
    /export\s+(const|let|var)\s+([A-Za-z_$][\w$]*)/g,
    (_match, kind: string, name: string) => {
      firstNamedExport ||= name;
      return `${kind} ${name}`;
    },
  );
  code = code.replace(
    /export\s+function\s+([A-Za-z_$][\w$]*)/g,
    (_match, name: string) => {
      firstNamedExport ||= name;
      return `function ${name}`;
    },
  );
  code = code.replace(
    /export\s+class\s+([A-Za-z_$][\w$]*)/g,
    (_match, name: string) => {
      firstNamedExport ||= name;
      return `class ${name}`;
    },
  );
  code = code.replace(/export\s*\{([^}]*)\};?/g, (_match, specifiers: string) => {
    for (const rawSpecifier of specifiers.split(',')) {
      const specifier = rawSpecifier.trim();
      const defaultMatch = specifier.match(/^([A-Za-z_$][\w$]*)\s+as\s+default$/);
      const reexportedDefaultName = defaultMatch?.[1];
      if (reexportedDefaultName) {
        defaultName = reexportedDefaultName;
        continue;
      }
      const namedMatch = specifier.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+[A-Za-z_$][\w$]*)?$/);
      const exportedName = namedMatch?.[1];
      if (exportedName) firstNamedExport ||= exportedName;
    }
    return '';
  });
  code = code.replace(/export\s*\{[^}]*\};?/g, '');

  return { code, defaultName: defaultName || firstNamedExport };
}

function componentFallbackExpression(defaultName: string | null): string {
  const names = [defaultName, 'App', 'Component', 'Preview'].filter(
    (value, index, list): value is string => Boolean(value) && list.indexOf(value) === index,
  );
  return names
    .map((name) => `(typeof ${name} !== 'undefined' ? ${name} : null)`)
    .concat('null')
    .join(' || ');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
