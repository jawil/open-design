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
 * iframe srcdoc, future Inspect/Comment panels — lives here.
 *
 * **Phase 1 features (active):**
 *   - Reload, Preview/Source toggle, Share menu (export jsx/html/zip)
 *   - Draw overlay (uses HtmlViewer's snapshot bridge for screenshot
 *     capture — see `runtime/react-component.ts → injectSnapshotBridge`)
 *   - Desktop / Tablet / Mobile viewport selector
 *   - Zoom controls (25–200%)
 *
 * **Phase 2 features (planned, not yet here):**
 *   - Inspect — `od:inspect-mode` bridge + a local InspectPanel clone
 *     of `FileViewer.tsx`'s
 *   - Comment / Board mode — `od:comment-mode` bridge + a local
 *     BoardComposerPopover clone
 *
 * Phase 2 will copy (not import) the InspectPanel / BoardComposerPopover
 * implementations so this file stays drop-in even if the HtmlViewer
 * upstream code drifts.
 */
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { fetchProjectFileText } from '../providers/registry';
import { buildReactComponentSrcdoc } from '../runtime/react-component';
import {
  exportAsJsx,
  exportReactComponentAsHtml,
  exportReactComponentAsZip,
} from '../runtime/exports';
import type { ProjectFile } from '../types';
import { Icon } from './Icon';
import { PreviewDrawOverlay, type PreviewDrawMode } from './PreviewDrawOverlay';
import {
  CodeWithLines,
  humanSize,
  PreviewViewportControls,
  previewScaleShellStyle,
  previewViewportStyle,
  type PreviewViewportId,
} from './FileViewer';

export function ReactComponentPreview({
  projectId,
  file,
}: {
  projectId: string;
  file: ProjectFile;
}) {
  const t = useT();
  const [mode, setMode] = useState<'preview' | 'source'>('preview');
  const [source, setSource] = useState<string | null>(null);
  const [srcDoc, setSrcDoc] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement | null>(null);

  // Toolbar state mirroring HtmlViewer's Phase-1 surface (Desktop +
  // Scale + Draw). Inspect / Comment land in Phase 2 and will pull
  // their own panels in here — see file docstring.
  const [previewViewport, setPreviewViewport] = useState<PreviewViewportId>('desktop');
  const [zoom, setZoom] = useState(100);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [drawOverlayOpen, setDrawOverlayOpen] = useState(false);
  const [drawOverlayMode, setDrawOverlayMode] = useState<PreviewDrawMode>('click');
  const zoomMenuRef = useRef<HTMLDivElement | null>(null);

  function bumpZoom(delta: number) {
    setZoom((z) => Math.max(25, Math.min(200, z + delta)));
  }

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
  // Surfaced in the parent console with a clear prefix so multiple
  // open previews don't get confused.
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

  // Rebuild srcDoc when source changes. Babel runs in the iframe, so
  // this is just string assembly here — sub-millisecond unless the
  // source is enormous, in which case we yield to the next tick to
  // keep the toolbar responsive.
  useEffect(() => {
    if (source === null) {
      setSrcDoc('');
      return;
    }
    let cancelled = false;
    const buildSrcDoc = () => {
      const next = buildReactComponentSrcdoc(source, { title: exportTitle });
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
  }, [source, exportTitle]);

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
                    if (next) setDrawOverlayMode('draw');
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
                key={`${file.name}-${reloadKey}`}
                data-testid="react-component-preview-frame"
                title={file.name}
                // `allow-same-origin` lets the iframe load same-origin
                // /preview-runtime.js without the cross-origin "Script
                // error" obfuscation that hides real init failures. The
                // trade-off is the iframe shares an origin with the
                // host SPA — for a developer-tool preview of locally
                // generated artifacts this is acceptable; for shipping
                // to untrusted users in a multi-tenant deployment,
                // tighten back to `allow-scripts allow-downloads` and
                // host the runtime bundle on a sibling subdomain.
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
    </div>
  );
}
