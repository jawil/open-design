import { describe, expect, it } from 'vitest';

import { buildReactComponentSrcdoc, prepareReactComponentSource } from '../../src/runtime/react-component';

describe('prepareReactComponentSource', () => {
  it('adapts a default function export for iframe rendering', () => {
    const out = prepareReactComponentSource(`
import React from 'react';
export default function Card() {
  return <div>Card</div>;
}
`);
    expect(out.code).not.toContain('import React');
    expect(out.code).toContain('function Card()');
    expect(out.code).toContain('window.__OpenDesignComponent');
    expect(out.code).toContain("typeof Card !== 'undefined' ? Card : null");
    expect(out.unsupportedImports).toEqual([]);
  });

  it('adapts a named component export for iframe rendering', () => {
    const out = prepareReactComponentSource('export const Preview = () => <main />;');
    expect(out.code).toContain('const Preview =');
    expect(out.code).toContain("typeof Preview !== 'undefined' ? Preview : null");
  });

  it('rewrites React hook imports to preview-runtime bindings', () => {
    const out = prepareReactComponentSource(`
import { useState, useEffect as useReactEffect } from 'react';
export default function Counter() {
  const [count, setCount] = useState(0);
  useReactEffect(() => setCount(1), []);
  return <button>{count}</button>;
}
`);
    expect(out.code).toContain(
      'const { useState, useEffect: useReactEffect } = window.__odPreviewRuntime.React;',
    );
    expect(out.code).toContain('function Counter()');
  });

  it('detects default re-exports before removing export specifiers', () => {
    const out = prepareReactComponentSource(`
const Foo = () => <main />;
export { Foo as default };
`);
    expect(out.code).not.toContain('export { Foo as default }');
    expect(out.code).toContain("typeof Foo !== 'undefined' ? Foo : null");
  });

  it('rewrites @otakus/* imports against the antd runtime keys', () => {
    const out = prepareReactComponentSource(`
import { Button, Form } from '@otakus/design';
import { PlusOutlined } from '@otakus/icons';
export default function Page() {
  return <Button icon={<PlusOutlined />}>Hi</Button>;
}
`);
    expect(out.code).toContain('const { Button, Form } = window.__odPreviewRuntime.antd;');
    expect(out.code).toContain(
      'const { PlusOutlined } = window.__odPreviewRuntime.antdIcons;',
    );
    expect(out.unsupportedImports).toEqual([]);
  });

  it('rewrites antd locale and dayjs/lodash defaults', () => {
    const out = prepareReactComponentSource(`
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import _ from 'lodash';
export default function Page() {
  return <div>{_.size([])} {dayjs().format()} {zhCN.locale}</div>;
}
`);
    expect(out.code).toContain('const zhCN = window.__odPreviewRuntime.antdLocaleZhCN;');
    expect(out.code).toContain('const dayjs = window.__odPreviewRuntime.dayjs;');
    expect(out.code).toContain('const _ = window.__odPreviewRuntime.lodash;');
  });

  it('drops type-only sub-paths from antd silently', () => {
    const out = prepareReactComponentSource(`
import type { ColumnsType } from 'antd/es/table';
import { Table } from 'antd';
export default function Page() { return <Table />; }
`);
    expect(out.code).not.toContain('antd/es/table');
    expect(out.code).toContain('const { Table } = window.__odPreviewRuntime.antd;');
    expect(out.unsupportedImports).toEqual([]);
  });

  it('drops dayjs locale side-effect imports silently', () => {
    const out = prepareReactComponentSource(`
import 'dayjs/locale/zh-cn';
import dayjs from 'dayjs';
export default function Page() { return <div>{dayjs().format()}</div>; }
`);
    expect(out.unsupportedImports).toEqual([]);
  });

  it('rewrites lodash subpath imports against the runtime lodash', () => {
    const out = prepareReactComponentSource(`
import debounce from 'lodash/debounce';
export default function Page() { return <div>{typeof debounce}</div>; }
`);
    expect(out.code).toContain(
      'const debounce = window.__odPreviewRuntime.lodash.debounce;',
    );
  });

  it('reports unsupported imports without throwing', () => {
    const out = prepareReactComponentSource(`
import axios from 'axios';
import { whatever } from 'some-other-pkg';
import 'a-side-effect-pkg';
export default function Page() { return <div />; }
`);
    expect(out.unsupportedImports).toContain('axios');
    expect(out.unsupportedImports).toContain('some-other-pkg');
    expect(out.unsupportedImports).toContain('a-side-effect-pkg');
  });
});

describe('buildReactComponentSrcdoc', () => {
  it('builds a sandbox document referencing the preview runtime', () => {
    const doc = buildReactComponentSrcdoc('export default function App(){ return <div /> }', {
      title: 'App',
      runtimeUrl: 'http://localhost:3000/preview-runtime.js',
      babelUrl: 'http://localhost:3000/preview-babel.js',
    });
    expect(doc).toContain('<!doctype html>');
    expect(doc).toContain('http://localhost:3000/preview-runtime.js');
    expect(doc).toContain('http://localhost:3000/preview-babel.js');
    expect(doc).toContain('window.__odPreviewRuntime');
    expect(doc).toContain('artifact.tsx');
    expect(doc).toContain('(0, eval)(compiled)');
  });

  it('emits a top-level error when source has unsupported imports', () => {
    const doc = buildReactComponentSrcdoc(
      `import axios from 'axios';\nexport default function App(){ return <div /> }`,
      {
        title: 'App',
        runtimeUrl: 'http://localhost:3000/preview-runtime.js',
        babelUrl: 'http://localhost:3000/preview-babel.js',
      },
    );
    expect(doc).toContain('Unsupported imports for the React preview runtime');
    expect(doc).toContain('"axios"');
  });
});
