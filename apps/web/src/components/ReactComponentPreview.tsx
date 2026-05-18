/**
 * ReactComponentPreview — standalone preview component for `.tsx` /
 * `.jsx` artifacts.
 *
 * **Why a separate file?**
 * Keeping all React-preview logic isolated from `HtmlViewer` (which
 * lives in `FileViewer.tsx`) means upstream open-design changes to
 * the HTML preview path don't conflict with this fork's React
 * additions. The single integration point is the dispatcher in
 * `FileViewer.tsx` (`if (renderer === 'react-component') return
 * <ReactComponentPreview ... />`); everything else — toolbar buttons,
 * iframe srcdoc, Inspect / Comment panels — lives here.
 *
 * **Features:**
 *   - Reload, Preview/Source toggle, Share menu (export jsx/html/zip)
 *   - Draw overlay (uses `injectSnapshotBridge` for screenshot capture)
 *   - Desktop / Tablet / Mobile viewport selector
 *   - Zoom controls (25–200%)
 *   - **Inspect mode** — click an element in the preview, see its
 *     selector + computed styles, tweak color / font / padding / radius
 *     live via the same `od:inspect-set` postMessage protocol
 *     `HtmlViewer` uses. The `InspectPanel` UI is imported directly
 *     from `FileViewer.tsx` (no duplication). "Save to source"
 *     persists overrides for HTML; for React it's a no-op + warning
 *     since React re-renders would clobber inline-style edits.
 *   - **Comment / Board mode** — click an element to attach a note.
 *     Reuses `BoardComposerPopover` and the `previewComments` flow
 *     from `FileWorkspace`'s callbacks. Pod / batch / side-panel
 *     features are intentionally omitted in this v1 (picker-only).
 *
 * The Inspect / Comment iframe-side bridges (`od:inspect-mode`,
 * `od:comment-mode`, `od:comment-target`) come from
 * `runtime/srcdoc.ts → injectSelectionBridge`, the SAME bridge HTML
 * artifacts use — so the iframe protocol is identical and panels
 * just work.
 */
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { fetchProjectFileText } from '../providers/registry';
import { buildReactComponentSrcdoc } from '../runtime/react-component';
import type { ReactComponentInfo } from '../runtime/react-inspect-bridge';
import {
  exportAsJsx,
  exportReactComponentAsHtml,
  exportReactComponentAsZip,
} from '../runtime/exports';
import type {
  ChatCommentAttachment,
  PreviewComment,
  PreviewCommentTarget,
  ProjectFile,
} from '../types';
import { targetFromSnapshot, type PreviewCommentSnapshot } from '../comments';
import { Icon } from './Icon';
import { PreviewDrawOverlay, type PreviewDrawMode } from './PreviewDrawOverlay';
import {
  CodeWithLines,
  humanSize,
  InspectPanel,
  PreviewViewportControls,
  previewScaleShellStyle,
  previewViewportStyle,
  type BoardTool,
  type InspectStyleSnapshot,
  type InspectTarget,
  type PreviewViewportId,
} from './FileViewer';
// Upstream extracted BoardComposerPopover into its own file. Importing
// from there directly keeps this file decoupled from FileViewer's
// internal module shape.
import { BoardComposerPopover } from './BoardComposerPopover';

// Subset of FileViewer's props that the React preview needs to wire
// the Comment feature into FileWorkspace's persistence layer. All
// optional — the component renders fine without them, just without
// comment save/remove plumbing.
export interface ReactComponentPreviewProps {
  projectId: string;
  file: ProjectFile;
  /**
   * Comments persisted for this file. Used to surface "existing note"
   * when the user re-clicks a previously-annotated element so the
   * BoardComposerPopover can preload its draft from the saved note.
   */
  previewComments?: PreviewComment[];
  onSavePreviewComment?: (
    target: PreviewCommentTarget,
    note: string,
    attachAfterSave: boolean,
  ) => Promise<PreviewComment | null>;
  onRemovePreviewComment?: (commentId: string) => Promise<void>;
  onSendBoardCommentAttachments?: (
    attachments: ChatCommentAttachment[],
  ) => Promise<void> | void;
  /**
   * True while the agent is mid-response. Disables the "Send batch"
   * action in the BoardComposerPopover so users don't double-attach
   * the same note to a turn that hasn't finished yet.
   */
  streaming?: boolean;
}

/**
 * Tiny banner that shows the React component identity for the
 * currently-selected element. Sits above InspectPanel /
 * BoardComposerPopover so the user (and AI) sees the meaningful
 * identifier — `Button { type='primary', icon=<PlusOutlined /> }` —
 * instead of the component-library auto-generated CSS classes.
 *
 * Floating top-right, same z-band as the panels, so it doesn't shift
 * the preview area layout. Click props for full value if truncated.
 */
function ReactComponentBanner({ info }: { info: ReactComponentInfo }) {
  return (
    <aside
      className="react-component-banner"
      data-testid="react-component-banner"
      style={{
        position: 'fixed',
        top: 72,
        right: 16,
        zIndex: 50,
        background: '#fff',
        border: '1px solid #d9d9d9',
        borderRadius: 8,
        boxShadow: '0 6px 16px 0 rgba(0,0,0,0.08), 0 3px 6px -4px rgba(0,0,0,0.12)',
        padding: '10px 12px',
        maxWidth: 360,
        font: '12px/1.5 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        color: 'rgba(0, 0, 0, 0.88)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <span
          style={{
            background: '#e6f4ff',
            color: '#1677ff',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: 0.4,
          }}
        >
          React
        </span>
        <strong style={{ fontSize: 13 }}>{info.name}</strong>
      </div>
      {info.props.length > 0 ? (
        <div style={{ color: 'rgba(0, 0, 0, 0.65)' }}>
          {info.props.map((p) => (
            <div
              key={p.name}
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={`${p.name}=${p.value}`}
            >
              <span style={{ color: '#0958d9' }}>{p.name}</span>
              <span style={{ color: 'rgba(0, 0, 0, 0.45)' }}>=</span>
              <span>{p.value}</span>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ color: 'rgba(0, 0, 0, 0.45)', fontStyle: 'italic' }}>
          (no props)
        </div>
      )}
    </aside>
  );
}

export function ReactComponentPreview({
  projectId,
  file,
  previewComments = [],
  onSavePreviewComment,
  onRemovePreviewComment,
  onSendBoardCommentAttachments,
  streaming = false,
}: ReactComponentPreviewProps) {
  const t = useT();
  const [mode, setMode] = useState<'preview' | 'source'>('preview');
  const [source, setSource] = useState<string | null>(null);
  const [srcDoc, setSrcDoc] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Toolbar state mirroring HtmlViewer's surface: viewport selector,
  // zoom controls, draw overlay.
  const [previewViewport, setPreviewViewport] = useState<PreviewViewportId>('desktop');
  const [zoom, setZoom] = useState(100);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [drawOverlayOpen, setDrawOverlayOpen] = useState(false);
  const [drawOverlayMode, setDrawOverlayMode] = useState<PreviewDrawMode>('click');
  const zoomMenuRef = useRef<HTMLDivElement | null>(null);

  // Inspect mode state. Mirrors the shape `HtmlViewer` uses so the
  // imported `InspectPanel` lights up identically. `inspectOverrides`
  // is kept here only for symmetry and as the source of truth for
  // `postInspectSet` — for React previews `saveInspectToSource` is a
  // no-op (React re-renders would clobber CSS overrides next render),
  // so we never persist them. The user just gets a live preview of
  // their tweaks until they reload.
  const [inspectMode, setInspectMode] = useState(false);
  const [activeInspectTarget, setActiveInspectTarget] = useState<InspectTarget | null>(null);
  const [savingInspect, setSavingInspect] = useState(false);
  const [inspectSavedAt, setInspectSavedAt] = useState<number | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  // Comment / board mode state.
  const [boardMode, setBoardMode] = useState(false);
  const [boardTool, setBoardTool] = useState<BoardTool>('inspect');
  const [activeCommentTarget, setActiveCommentTarget] = useState<PreviewCommentSnapshot | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [sendingBoardBatch] = useState(false);

  // React fiber info for the currently-selected element. Replaces the
  // CSS-class header you'd see in HTML preview ("button.ant-btn.css-…")
  // with the actual component identity ("Button { type='primary' }").
  // The companion bridge in `runtime/react-inspect-bridge.ts` extracts
  // it from the iframe's React fiber tree on demand.
  const [activeComponentInfo, setActiveComponentInfo] = useState<ReactComponentInfo | null>(null);
  const activeElementId = activeInspectTarget?.elementId ?? activeCommentTarget?.elementId ?? null;

  function bumpZoom(delta: number) {
    setZoom((z) => Math.max(25, Math.min(200, z + delta)));
  }

  // Close zoom menu on outside click / Escape.
  useEffect(() => {
    if (!zoomMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (!zoomMenuRef.current) return;
      if (!zoomMenuRef.current.contains(e.target as Node)) setZoomMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [zoomMenuOpen]);

  // Fetch the source whenever the file changes or reload is hit.
  useEffect(() => {
    setSource(null);
    let cancelled = false;
    void fetchProjectFileText(projectId, file.name).then((text) => {
      if (!cancelled) setSource(text ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [projectId, file.name, file.mtime, reloadKey]);

  // Forward console.error from the iframe to the parent's devtools.
  // The srcdoc installs an override that postMessages each error here.
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      const data = e.data as { type?: string; level?: string; args?: string[] } | null;
      if (!data || data.type !== 'od-preview-console') return;
      const args = Array.isArray(data.args) ? data.args : [];
      // eslint-disable-next-line no-console
      console.error('[react-preview iframe]', ...args);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Close share menu on outside click / Escape.
  useEffect(() => {
    if (!shareMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (!shareRef.current) return;
      if (!shareRef.current.contains(e.target as Node)) setShareMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [shareMenuOpen]);

  const exportTitle = file.name.replace(/\.(jsx|tsx)$/i, '') || file.name;
  const sourceExtension = file.name.toLowerCase().endsWith('.tsx') ? '.tsx' : '.jsx';

  // Rebuild srcDoc when source changes. Babel runs in the iframe.
  useEffect(() => {
    if (source === null) {
      setSrcDoc('');
      return;
    }
    let cancelled = false;
    const buildSrcDoc = () => {
      const next = buildReactComponentSrcdoc(source, {
        title: exportTitle,
        initialInspectMode: inspectMode,
        initialCommentMode: boardMode,
      });
      if (!cancelled) setSrcDoc(next);
    };
    if (source.length > 100_000) {
      setSrcDoc('');
      const timeout = window.setTimeout(buildSrcDoc, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timeout);
      };
    }
    buildSrcDoc();
    return () => {
      cancelled = true;
    };
    // We intentionally exclude `inspectMode` / `boardMode` from the
    // dep list — those are toggled at runtime via postMessage (next
    // useEffect block) so the iframe doesn't fully reload when modes
    // flip. The initial mode bake-in is only used the FIRST time the
    // iframe loads for a given source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, exportTitle]);

  // Re-post mode toggles whenever they change — covers toggling
  // inspect/board on/off without rebuilding srcDoc.
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'od:inspect-mode', enabled: inspectMode }, '*');
  }, [inspectMode, srcDoc]);

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: 'od:comment-mode', enabled: boardMode, mode: boardTool },
      '*',
    );
  }, [boardMode, boardTool, srcDoc]);

  // Inspect picker: receive `od:comment-target` from the iframe when
  // inspect mode is active, treat the payload as the panel's seed.
  useEffect(() => {
    if (!inspectMode) return;
    function onMessage(ev: MessageEvent) {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as
        | {
            type?: string;
            elementId?: string;
            selector?: string;
            label?: string;
            text?: string;
            style?: InspectStyleSnapshot;
          }
        | null;
      if (!data || data.type !== 'od:comment-target') return;
      if (!data.elementId || !data.selector) return;
      setActiveInspectTarget({
        elementId: String(data.elementId),
        selector: String(data.selector),
        label: String(data.label || ''),
        text: String(data.text || ''),
        style: data.style && typeof data.style === 'object' ? data.style : {},
      });
      setInspectError(null);
      setInspectSavedAt(null);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [inspectMode]);

  // Comment / board picker: same `od:comment-target` payload, routed
  // to the comment composer instead. We only listen when boardMode
  // is on so a stale target from inspect mode doesn't appear in the
  // composer (and vice versa).
  useEffect(() => {
    if (!boardMode) return;
    function onMessage(ev: MessageEvent) {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as
        | {
            type?: string;
            elementId?: string;
            selector?: string;
            label?: string;
            text?: string;
            position?: PreviewCommentSnapshot['position'];
            htmlHint?: string;
          }
        | null;
      if (!data || data.type !== 'od:comment-target') return;
      if (!data.elementId || !data.selector) return;
      const snapshot: PreviewCommentSnapshot = {
        filePath: file.name,
        elementId: String(data.elementId),
        selector: String(data.selector),
        label: String(data.label || ''),
        text: String(data.text || ''),
        position: data.position ?? { x: 0, y: 0, width: 0, height: 0 },
        htmlHint: typeof data.htmlHint === 'string' ? data.htmlHint : '',
      };
      const existing = previewComments.find(
        (comment) => comment.elementId === snapshot.elementId,
      );
      setActiveCommentTarget(snapshot);
      setCommentDraft(existing?.note ?? '');
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [boardMode, file.name, previewComments]);

  // Ask the iframe-side react-inspect-bridge for the component identity
  // of whatever element is currently selected. Re-runs whenever the
  // selection changes so the banner stays in sync.
  useEffect(() => {
    if (!activeElementId) {
      setActiveComponentInfo(null);
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: 'od:react-component-request', elementId: activeElementId },
      '*',
    );
  }, [activeElementId]);

  // Receive react-inspect-bridge replies. Validates ev.source so a
  // sibling iframe / extension can't spoof component info.
  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as
        | {
            type?: string;
            elementId?: string;
            component?: ReactComponentInfo | null;
          }
        | null;
      if (!data || data.type !== 'od:react-component-result') return;
      // Only accept the reply for the currently-selected element. A
      // late reply for a previously-selected element should not stomp
      // the new selection's banner.
      if (data.elementId !== activeElementId) return;
      setActiveComponentInfo(data.component ?? null);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeElementId]);

  function postInspectSet(elementId: string, selector: string, prop: string, value: string) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: 'od:inspect-set', elementId, selector, prop, value },
      '*',
    );
  }

  function postInspectReset(elementId?: string) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'od:inspect-reset', elementId }, '*');
  }

  // Inspect "Save to source" is a no-op for React previews. CSS
  // overrides applied by the bridge live in the iframe's `<style>`
  // block; persisting them into the .tsx source would mean adding a
  // top-level `<style>` element or inline `style={{...}}` props per
  // selected element, which React would either ignore (vs. its own
  // styling) or reset on re-render anyway. We surface the limitation
  // via the panel's `error` slot so the user sees why nothing got
  // persisted, and clear the saving spinner immediately.
  function saveInspectToSource() {
    setSavingInspect(true);
    setInspectError(
      "React previews don't persist inspect overrides to source — " +
        "the iframe's live edit will reset on reload. To make a change " +
        'permanent, edit the .tsx source directly.',
    );
    setSavingInspect(false);
    setInspectSavedAt(null);
  }

  function activateBoard(nextTool?: BoardTool) {
    setMode('preview');
    setBoardMode(true);
    if (nextTool) setBoardTool(nextTool);
    setInspectMode(false);
  }

  function clearBoardComposer() {
    setActiveCommentTarget(null);
    setCommentDraft('');
  }

  async function savePersistentComment() {
    if (!activeCommentTarget || !onSavePreviewComment) return;
    const note = commentDraft.trim();
    if (!note) return;
    const target: PreviewCommentTarget = targetFromSnapshot(activeCommentTarget);
    await onSavePreviewComment(target, note, false);
    clearBoardComposer();
  }

  return (
    <div className="viewer react-component-viewer">
      <div className="viewer-toolbar">
        <div className="viewer-toolbar-left">
          <button
            type="button"
            className="icon-only"
            onClick={() => setReloadKey((n) => n + 1)}
            title={t('fileViewer.reload')}
            aria-label={t('fileViewer.reloadAria')}
          >
            <Icon name="reload" size={14} />
          </button>
          <span className="viewer-meta">
            {t('fileViewer.reactMeta', { size: humanSize(file.size) })}
          </span>
        </div>
        <div className="viewer-toolbar-actions">
          <div className="viewer-tabs">
            <button
              type="button"
              className={`viewer-tab ${mode === 'preview' ? 'active' : ''}`}
              onClick={() => setMode('preview')}
            >
              {t('fileViewer.preview')}
            </button>
            <button
              type="button"
              className={`viewer-tab ${mode === 'source' ? 'active' : ''}`}
              onClick={() => setMode('source')}
            >
              {t('fileViewer.source')}
            </button>
          </div>
          {mode === 'preview' && source !== null ? (
            <>
              <span className="viewer-divider" aria-hidden />
              <button
                className={`viewer-action${drawOverlayOpen ? ' active' : ''}`}
                type="button"
                data-testid="draw-overlay-toggle"
                title={t('fileViewer.draw')}
                aria-pressed={drawOverlayOpen}
                onClick={() => {
                  setDrawOverlayOpen((v) => {
                    const next = !v;
                    if (next) {
                      setDrawOverlayMode('draw');
                      setInspectMode(false);
                      setBoardMode(false);
                      clearBoardComposer();
                    }
                    return next;
                  });
                }}
              >
                <Icon name="draw" size={13} />
                <span>{t('fileViewer.draw')}</span>
              </button>
              <span className="viewer-divider" aria-hidden />
              <PreviewViewportControls
                viewport={previewViewport}
                onViewport={setPreviewViewport}
                t={t}
              />
              <span className="viewer-divider" aria-hidden />
              <button
                className={`viewer-action viewer-comment-toggle${boardMode ? ' active' : ''}`}
                type="button"
                data-testid="board-mode-toggle"
                title={t('fileViewer.comment')}
                aria-pressed={boardMode}
                onClick={() => {
                  if (boardMode) {
                    setBoardMode(false);
                    clearBoardComposer();
                    return;
                  }
                  setInspectMode(false);
                  setDrawOverlayOpen(false);
                  activateBoard(boardTool);
                }}
              >
                <Icon name="comment" size={13} />
                <span>{t('fileViewer.comment')}</span>
              </button>
              <button
                className={`viewer-action${inspectMode ? ' active' : ''}`}
                type="button"
                data-testid="inspect-mode-toggle"
                title="Inspect"
                aria-pressed={inspectMode}
                onClick={() => {
                  setInspectMode((v) => {
                    const next = !v;
                    if (next) {
                      setBoardMode(false);
                      clearBoardComposer();
                      setDrawOverlayOpen(false);
                      setMode('preview');
                    }
                    return next;
                  });
                }}
              >
                <Icon name="tweaks" size={13} />
                <span>Inspect</span>
              </button>
              <span className="viewer-divider" aria-hidden />
              <button
                type="button"
                className="icon-only"
                onClick={() => bumpZoom(-25)}
                title={t('fileViewer.zoomOut')}
                aria-label={t('fileViewer.zoomOut')}
              >
                <Icon name="minus" size={14} />
              </button>
              <div className="zoom-menu" ref={zoomMenuRef}>
                <button
                  type="button"
                  className="viewer-action zoom-trigger"
                  aria-haspopup="menu"
                  aria-expanded={zoomMenuOpen}
                  onClick={() => setZoomMenuOpen((v) => !v)}
                  style={{ minWidth: 64 }}
                >
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{zoom}%</span>
                  <Icon name="chevron-down" size={11} />
                </button>
                {zoomMenuOpen ? (
                  <div className="zoom-menu-popover" role="menu">
                    {[50, 75, 100, 125, 150, 200].map((level) => (
                      <button
                        key={level}
                        type="button"
                        className={`zoom-menu-item${zoom === level ? ' active' : ''}`}
                        role="menuitem"
                        onClick={() => {
                          setZoom(level);
                          setZoomMenuOpen(false);
                        }}
                      >
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{level}%</span>
                        {zoom === level ? <Icon name="check" size={13} /> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="icon-only"
                onClick={() => bumpZoom(25)}
                title={t('fileViewer.zoomIn')}
                aria-label={t('fileViewer.zoomIn')}
              >
                <Icon name="plus" size={14} />
              </button>
            </>
          ) : null}
          {source !== null ? (
            <>
              <span className="viewer-divider" aria-hidden />
              <div className="share-menu" ref={shareRef}>
                <button
                  type="button"
                  className="viewer-action primary"
                  aria-haspopup="menu"
                  aria-expanded={shareMenuOpen}
                  onClick={() => setShareMenuOpen((v) => !v)}
                >
                  <span>{t('fileViewer.shareLabel')}</span>
                  <Icon name="chevron-down" size={11} />
                </button>
                {shareMenuOpen ? (
                  <div className="share-menu-popover" role="menu">
                    <button
                      type="button"
                      className="share-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setShareMenuOpen(false);
                        exportAsJsx(source, exportTitle, sourceExtension);
                      }}
                    >
                      <span className="share-menu-icon"><Icon name="file-code" size={14} /></span>
                      <span>{t('fileViewer.exportJsx')}</span>
                    </button>
                    <button
                      type="button"
                      className="share-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setShareMenuOpen(false);
                        exportReactComponentAsHtml(source, exportTitle);
                      }}
                    >
                      <span className="share-menu-icon"><Icon name="file" size={14} /></span>
                      <span>{t('fileViewer.exportReactHtml')}</span>
                    </button>
                    <div className="share-menu-divider" />
                    <button
                      type="button"
                      className="share-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setShareMenuOpen(false);
                        exportReactComponentAsZip(source, exportTitle, sourceExtension);
                      }}
                    >
                      <span className="share-menu-icon"><Icon name="download" size={14} /></span>
                      <span>{t('fileViewer.exportZip')}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>
      <div
        className="viewer-body"
        style={previewViewportStyle(previewViewport, zoom / 100)}
      >
        {source === null || (mode === 'preview' && !srcDoc) ? (
          <div className="viewer-empty">{t('fileViewer.loading')}</div>
        ) : mode === 'preview' ? (
          <PreviewDrawOverlay
            active={drawOverlayOpen}
            onActiveChange={setDrawOverlayOpen}
            onModeChange={setDrawOverlayMode}
            filePath={file.name}
          >
            <div style={previewScaleShellStyle(previewViewport, zoom / 100)}>
              <iframe
                ref={iframeRef}
                key={`${file.name}-${reloadKey}`}
                data-testid="react-component-preview-frame"
                title={file.name}
                // `allow-same-origin` lets the iframe load same-origin
                // /preview-runtime.js without the cross-origin "Script
                // error" obfuscation that hides real init failures.
                sandbox="allow-scripts allow-downloads allow-same-origin"
                srcDoc={srcDoc}
                style={{ width: '100%', height: '100%', border: 0 }}
              />
            </div>
          </PreviewDrawOverlay>
        ) : (
          <CodeWithLines text={source} />
        )}
      </div>
      {activeComponentInfo && (inspectMode || boardMode) ? (
        <ReactComponentBanner info={activeComponentInfo} />
      ) : null}
      {inspectMode && activeInspectTarget ? (
        <InspectPanel
          target={activeInspectTarget}
          onApply={(prop, value) =>
            postInspectSet(
              activeInspectTarget.elementId,
              activeInspectTarget.selector,
              prop,
              value,
            )
          }
          onResetElement={(elementId) => postInspectReset(elementId)}
          onSaveToSource={saveInspectToSource}
          onClose={() => setActiveInspectTarget(null)}
          saving={savingInspect}
          savedAt={inspectSavedAt}
          error={inspectError}
        />
      ) : null}
      {boardMode && activeCommentTarget ? (
        // BoardComposerPopover header still shows the CSS-class label
        // its own header builder picks (e.g. "button.ant-btn.css-…").
        // The ReactComponentBanner above provides the component-level
        // identity so users see both: which DOM node, and which
        // React component it's part of.
        <BoardComposerPopover
          target={activeCommentTarget}
          existing={
            previewComments.find((c) => c.elementId === activeCommentTarget.elementId) ?? null
          }
          draft={commentDraft}
          notes={[]}
          onDraft={setCommentDraft}
          onAddDraft={() => {
            // v1 picker-only mode: queue + batch send isn't wired
            // yet. Treat "Add" as a save shortcut so users still get
            // single-note persistence without a separate Save click.
            void savePersistentComment();
          }}
          onRemoveQueuedNote={() => {
            // No queue in v1.
          }}
          onClose={clearBoardComposer}
          onSaveComment={() => {
            void savePersistentComment();
          }}
          onSendBatch={async () => {
            // Batch send (queue → onSendBoardCommentAttachments) is
            // not wired in v1. Saving the current draft as a single
            // comment is the closest equivalent.
            if (onSendBoardCommentAttachments) {
              // Reserved hook so callers don't see a no-op here once
              // we wire pods + queue in v2. For now, just save.
              await savePersistentComment();
            } else {
              await savePersistentComment();
            }
          }}
          onRemove={async (commentId) => {
            if (onRemovePreviewComment) await onRemovePreviewComment(commentId);
          }}
          sending={sendingBoardBatch || streaming}
          t={t}
        />
      ) : null}
    </div>
  );
}
