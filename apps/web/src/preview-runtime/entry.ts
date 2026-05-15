/**
 * React-component preview runtime — bundle entrypoint.
 *
 * Built by `apps/web/scripts/build-preview-runtime.mjs` into
 * `public/preview-runtime.js` for the React-artifact preview iframe to
 * load via `<script src="…/preview-runtime.js">`. The iframe-side
 * `react-component.ts` then rewrites the user's bare imports
 * (`import { Button } from '@otakus/design'`) to property reads on
 * `window.__odPreviewRuntime`.
 *
 * Adding a new company-internal package:
 *   1. `pnpm --filter @open-design/web add <pkg>`
 *   2. Add an `import` here AND a key on the `runtime` object below.
 *   3. Add the same package name + key in
 *      `apps/web/src/runtime/react-component.ts` (KNOWN_IMPORT_SOURCES).
 *   4. `pnpm --filter @open-design/web run build:preview-runtime`
 *
 * Strategy notes:
 *   - We assign `__odPreviewRuntime` as an empty shell FIRST, then
 *     populate inside a try/catch. That way if any single package's
 *     module-init throws (e.g. antd-style on a sandbox quirk), the
 *     iframe runtime sees `__odPreviewRuntime.__error` with a real
 *     stack trace instead of a generic "missing" failure mode.
 *   - `Babel` is loaded by a separate `<script src=preview-babel.js>`
 *     BEFORE this script, so by the time we run, `globalThis.Babel`
 *     exists. We snapshot it onto the runtime for symmetry with the
 *     other namespaces.
 */
import * as React from 'react';
import * as ReactDOM from 'react-dom/client';
import * as antd from 'antd';
import * as antdIcons from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import dayjs from 'dayjs';
// Side-effect locale registrations so user code can call
// `dayjs.locale('zh-cn')` without explicitly importing the locale.
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/en';
import _ from 'lodash';

// Same shape as the populated runtime so the rewriter has typed access.
interface PreviewRuntime {
  React: typeof React;
  ReactDOM: typeof ReactDOM;
  antd: typeof antd;
  antdIcons: typeof antdIcons;
  antdLocaleZhCN: typeof zhCN;
  antdLocaleEnUS: typeof enUS;
  dayjs: typeof dayjs;
  lodash: typeof _;
  Babel: unknown;
}

type RuntimeShell = Partial<PreviewRuntime> & { __error?: string };
const shell: RuntimeShell = {};
(globalThis as unknown as { __odPreviewRuntime: RuntimeShell }).__odPreviewRuntime = shell;

try {
  shell.React = React;
  shell.ReactDOM = ReactDOM;
  shell.antd = antd;
  shell.antdIcons = antdIcons;
  shell.antdLocaleZhCN = zhCN;
  shell.antdLocaleEnUS = enUS;
  shell.dayjs = dayjs;
  shell.lodash = _;
  shell.Babel = (globalThis as unknown as { Babel?: unknown }).Babel;
} catch (err) {
  shell.__error = err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err);
}
