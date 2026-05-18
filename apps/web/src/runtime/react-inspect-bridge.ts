/**
 * React-aware inspect bridge.
 *
 * Sits inside the React preview iframe alongside the standard
 * selection / snapshot bridges from `srcdoc.ts`. When the host
 * (ReactComponentPreview) has selected an element via the existing
 * `od:comment-target` flow, it asks this bridge for the React-side
 * identity of that element — which COMPONENT rendered the DOM node,
 * and what PROPS were on that component at render time. Same idea
 * React DevTools uses, just stripped down to the parts the host
 * panel needs to display.
 *
 * Why we need it: in HTML previews, a CSS selector like `div.toolbar`
 * is meaningful — it identifies a place in the source. In React
 * previews authored with antd / @otakus/design, the bridge would
 * surface things like `button.ant-btn.css-mncuj7` — which means
 * nothing to a developer or to the AI. The actual identity the user
 * cares about is "the `<Button type='primary'>` inside `<Form.Item>`
 * at line 47". This bridge extracts that.
 *
 * Protocol:
 *   in:  { type: 'od:react-component-request', elementId }
 *   out: { type: 'od:react-component-result', elementId,
 *          component: { name, props } | null }
 *
 * The component returned is the NEAREST function/class fiber above
 * the host DOM node — i.e. the component that directly rendered the
 * clicked element. Props are filtered to JSON-safe values; functions
 * survive as the literal string '[Function]' so the prompt sees
 * "onClick=[Function]" instead of dropping the prop entirely.
 */

const REACT_INSPECT_BRIDGE_SCRIPT = `<script data-od-react-inspect-bridge>(function(){
  // Find the React fiber attached to a DOM node. React 17+ uses
  // __reactFiber$<random>; pre-17 used __reactInternalInstance$<random>.
  function getFiber(node){
    if (!node) return null;
    var keys = Object.keys(node);
    for (var i = 0; i < keys.length; i++){
      var k = keys[i];
      if (k.indexOf('__reactFiber$') === 0) return node[k];
      if (k.indexOf('__reactInternalInstance$') === 0) return node[k];
    }
    return null;
  }

  // Resolve the user-meaningful name for a fiber's type slot. Function
  // and class components have displayName / name. ForwardRef + Memo wrap
  // their inner type; recurse one step. Strings (host elements) and
  // anonymous fibers return null so the caller skips them.
  function fiberName(type){
    if (!type) return null;
    if (typeof type === 'string') return null; // 'div', 'button', ...
    if (typeof type === 'function') {
      return type.displayName || type.name || null;
    }
    if (typeof type === 'object') {
      // ForwardRef: { $$typeof, render }
      if (typeof type.render === 'function') {
        return type.displayName || type.render.displayName || type.render.name || 'ForwardRef';
      }
      // Memo: { $$typeof, type }
      if (type.type) {
        return fiberName(type.type) || 'Memo';
      }
      // Provider / Consumer / Context / Suspense / Fragment etc.
      // We deliberately skip these — they're not "the component" the
      // user wants to identify, they're plumbing.
      return null;
    }
    return null;
  }

  // Walk up the fiber tree to find the nearest non-host, non-plumbing
  // owner. This skips Provider / Consumer / Suspense / Fragment by
  // virtue of fiberName returning null for them.
  function nearestOwner(fiber){
    var current = fiber;
    var depth = 0;
    while (current && depth < 50) {
      var name = fiberName(current.type);
      if (name) return { fiber: current, name: name };
      current = current.return;
      depth++;
    }
    return null;
  }

  // Render a prop value into a short, prompt-friendly string.
  // - strings           → '"foo"'
  // - numbers / bools   → '42' / 'true'
  // - null/undefined    → 'null' / 'undefined'
  // - functions         → '[Function]'
  // - React element     → '<ComponentName />'
  // - arrays / objects  → JSON.stringify, truncated. Falls back to
  //                       '[Object]' if circular / non-serializable.
  function renderValue(value){
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'function') return '[Function]';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (typeof value === 'object') {
      // React element: $$typeof === Symbol.for('react.element')
      if (value.$$typeof && typeof value.$$typeof === 'symbol' && value.type) {
        var name = fiberName(value.type) || (typeof value.type === 'string' ? value.type : 'Element');
        return '<' + name + ' />';
      }
      try {
        var s = JSON.stringify(value);
        if (typeof s === 'string') {
          return s.length > 100 ? s.slice(0, 97) + '...' : s;
        }
      } catch (_) {}
      if (Array.isArray(value)) return '[Array(' + value.length + ')]';
      return '[Object]';
    }
    return String(value);
  }

  // Build the prop list for display. Skip React internals (key, ref)
  // and 'children' (the latter is usually noisy and shown via
  // separate \"text\" snapshot in the bridge already). Keep ordering
  // stable: alphabetic so the UI doesn't jump.
  function summarizeProps(props){
    if (!props || typeof props !== 'object') return [];
    var out = [];
    var keys = Object.keys(props).sort();
    for (var i = 0; i < keys.length; i++){
      var k = keys[i];
      if (k === 'children' || k === 'key' || k === 'ref') continue;
      out.push({ name: k, value: renderValue(props[k]) });
      if (out.length >= 12) break; // hard cap so the UI stays one-line-ish
    }
    return out;
  }

  // Locate the DOM node identified by elementId. The selection bridge
  // tags every clickable element with data-od-id; we use the same
  // attribute here so we look up exactly what the user clicked.
  function findNode(elementId){
    if (!elementId) return null;
    var safe = String(elementId).replace(/"/g, '\\\\"');
    return document.querySelector('[data-od-id="' + safe + '"]');
  }

  function handleRequest(elementId){
    var node = findNode(elementId);
    if (!node) {
      window.parent.postMessage({
        type: 'od:react-component-result',
        elementId: elementId,
        component: null,
      }, '*');
      return;
    }
    var fiber = getFiber(node);
    var owner = nearestOwner(fiber);
    if (!owner) {
      window.parent.postMessage({
        type: 'od:react-component-result',
        elementId: elementId,
        component: null,
      }, '*');
      return;
    }
    var props = owner.fiber.memoizedProps || {};
    window.parent.postMessage({
      type: 'od:react-component-result',
      elementId: elementId,
      component: {
        name: owner.name,
        props: summarizeProps(props),
      },
    }, '*');
  }

  window.addEventListener('message', function(ev){
    var data = ev && ev.data;
    if (!data || data.type !== 'od:react-component-request') return;
    if (typeof data.elementId !== 'string') return;
    try {
      handleRequest(data.elementId);
    } catch (err) {
      // Last-ditch error reply so the host doesn't hang waiting forever.
      window.parent.postMessage({
        type: 'od:react-component-result',
        elementId: data.elementId,
        component: null,
        error: err && err.message ? String(err.message) : 'react-inspect-bridge failed',
      }, '*');
    }
  });
})();</script>`;

export interface ReactComponentInfo {
  name: string;
  props: Array<{ name: string; value: string }>;
}

export function injectReactInspectBridge(doc: string): string {
  // Insert the bridge script just before </body>. Same pattern the
  // snapshot / selection bridges use; ordering doesn't matter because
  // each bridge listens on its own message types.
  const closingBody = '</body>';
  const idx = doc.lastIndexOf(closingBody);
  if (idx < 0) return doc + REACT_INSPECT_BRIDGE_SCRIPT;
  return doc.slice(0, idx) + REACT_INSPECT_BRIDGE_SCRIPT + doc.slice(idx);
}
