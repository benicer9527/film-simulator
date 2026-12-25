import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportDialog } from '../components/ExportDialog';
import { FilterList } from '../components/FilterList';
import { StrengthSlider } from '../components/StrengthSlider';
import { UploadZone } from '../components/UploadZone';
import { buildBuiltinLut } from '../engine/lut/builtinLuts';
import type { CubeLut } from '../engine/lut/types';
import {
  getWebGL2Capabilities,
  WebGL2NotSupportedError,
  WebGL2Renderer,
} from '../engine/renderer/WebGL2Renderer';
import { exportImage, triggerDownload, type ExportOptions } from '../features/export/exportImage';
import { decodeImageFile, type DecodedImage } from '../features/image/decode';
import { fitWithinMaxEdge } from '../features/image/geometry';
import { getCachedLut, importCubeFile, type LutEntry } from '../features/lut/cache';

const PREVIEW_MAX_EDGE = 1200;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGL2Renderer | null>(null);
  // Pixel / GPU resources live in refs, never in React state.
  const imageRef = useRef<DecodedImage | null>(null);
  const lutRef = useRef<CubeLut | null>(null);
  const rafRef = useRef<number | null>(null);
  const strengthRef = useRef(1);
  const showOriginalRef = useRef(false);

  const [webglSupported, setWebglSupported] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [imageMeta, setImageMeta] = useState<{
    width: number;
    height: number;
    name: string;
  } | null>(null);
  const [activeLutId, setActiveLutId] = useState('original');
  const [userLuts, setUserLuts] = useState<LutEntry[]>([]);
  const [strength, setStrength] = useState(100);
  const [showOriginal, setShowOriginal] = useState(false);
  const [busy, setBusy] = useState<'loading' | 'processing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const renderer = rendererRef.current;
      if (!renderer) return;
      renderer.setStrength(strengthRef.current);
      renderer.setShowOriginal(showOriginalRef.current);
      renderer.render();
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !getWebGL2Capabilities()) {
      setWebglSupported(false);
      return;
    }
    let renderer: WebGL2Renderer;
    try {
      renderer = new WebGL2Renderer(canvas, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => {
          setContextLost(false);
          scheduleRender();
        },
      });
    } catch (err) {
      setError(err instanceof WebGL2NotSupportedError ? err.message : errorMessage(err));
      setWebglSupported(false);
      return;
    }
    rendererRef.current = renderer;
    const initialLut = getCachedLut('original', () => buildBuiltinLut('original')!);
    lutRef.current = initialLut;
    renderer.setLut(initialLut);
    scheduleRender();

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [scheduleRender]);

  const applyLut = useCallback(
    (id: string, userEntry?: LutEntry) => {
      const lut =
        userEntry?.lut ??
        (id.startsWith('user:')
          ? userLuts.find((item) => item.id === id)?.lut
          : getCachedLut(id, () => buildBuiltinLut(id)!));
      if (!lut) return;
      try {
        rendererRef.current?.setLut(lut);
        lutRef.current = lut;
        setActiveLutId(id);
        scheduleRender();
      } catch (err) {
        setError(errorMessage(err));
      }
    },
    [scheduleRender, userLuts],
  );

  const handlePhoto = async (file: File) => {
    setError(null);
    setBusy('loading');
    try {
      const decoded = await decodeImageFile(file);
      imageRef.current = decoded;
      const renderer = rendererRef.current;
      if (renderer) {
        renderer.setImage(decoded.canvas);
        const preview = fitWithinMaxEdge(
          { width: decoded.width, height: decoded.height },
          PREVIEW_MAX_EDGE,
        );
        renderer.renderAtSize(preview.width, preview.height);
      }
      setImageMeta({ width: decoded.width, height: decoded.height, name: file.name });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleImportCube = async (file: File) => {
    setError(null);
    setBusy('processing');
    try {
      const entry = await importCubeFile(file);
      setUserLuts((prev) => [...prev, entry]);
      applyLut(entry.id, entry);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleStrength = (value: number) => {
    setStrength(value);
    strengthRef.current = value / 100;
    scheduleRender();
  };

  const setCompare = (show: boolean) => {
    showOriginalRef.current = show;
    setShowOriginal(show);
    scheduleRender();
  };

  const handleExport = async (options: ExportOptions) => {
    if (!imageRef.current || !lutRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      const result = await exportImage(
        imageRef.current,
        lutRef.current,
        strengthRef.current,
        options,
      );
      triggerDownload(result);
      setExportOpen(false);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          胶片模拟 <span className="brand-sub">纯本地 · WebGL2 3D LUT</span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!imageMeta || !webglSupported || contextLost}
          onClick={() => {
            setExportError(null);
            setExportOpen(true);
          }}
        >
          导出
        </button>
      </header>

      <main className="workspace">
        <section
          className={`stage${imageMeta ? ' stage-interactive' : ''}`}
          aria-label="照片预览区，按住查看原图"
          onPointerDown={() => imageMeta && setCompare(true)}
          onPointerUp={() => imageMeta && setCompare(false)}
          onPointerLeave={() => imageMeta && setCompare(false)}
          onPointerCancel={() => imageMeta && setCompare(false)}
          onKeyDown={(e) => {
            if (imageMeta && (e.key === ' ' || e.key === 'Enter')) {
              e.preventDefault();
              setCompare(true);
            }
          }}
          onKeyUp={(e) => {
            if (imageMeta && (e.key === ' ' || e.key === 'Enter')) setCompare(false);
          }}
        >
          <canvas ref={canvasRef} style={{ display: !imageMeta ? 'none' : undefined }} />
          {!imageMeta && !webglSupported && (
            <div className="empty-state">
              <h2>无法启动 WebGL2</h2>
              <p>当前浏览器或设备不支持 WebGL2，无法实时预览滤镜。请升级浏览器后重试。</p>
            </div>
          )}
          {!imageMeta && webglSupported && (
            <div className="empty-state">
              <h2>把照片拖进来，开始调色</h2>
              <p>支持 JPEG / PNG 与 .cube 3D LUT · 照片与 LUT 全程不出本机</p>
            </div>
          )}
          {showOriginal && <span className="original-badge">原图</span>}
        </section>

        <aside className="sidebar" aria-label="控制面板">
          <div>
            <h3 className="panel-title">照片</h3>
            <UploadZone
              onFile={handlePhoto}
              disabled={busy !== null || !webglSupported}
              imageInfo={
                imageMeta ? `${imageMeta.name} · ${imageMeta.width}×${imageMeta.height}` : undefined
              }
            />
          </div>

          <FilterList
            activeId={activeLutId}
            userLuts={userLuts}
            onSelect={(id) => applyLut(id)}
            onImportCube={handleImportCube}
            disabled={busy !== null || !webglSupported}
          />

          <StrengthSlider
            value={strength}
            onChange={handleStrength}
            disabled={!imageMeta || !webglSupported}
          />

          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}
        </aside>
      </main>

      <footer className="statusbar">
        <div className="hint">
          <span>{imageMeta ? '按住画面查看原图' : '拖拽照片到画面或点击上传'}</span>
          <span>照片与 LUT 全程本地处理，绝不上传</span>
        </div>
        <span>
          {busy === 'loading'
            ? '正在解码照片…'
            : busy === 'processing'
              ? '正在解析 LUT…'
              : contextLost
                ? 'WebGL 上下文丢失，等待恢复…'
                : imageMeta
                  ? `${imageMeta.width}×${imageMeta.height} · LUT ${lutRef.current?.size ?? 0}³`
                  : '就绪'}
        </span>
      </footer>

      {exportOpen && imageMeta && (
        <ExportDialog
          originalSize={{ width: imageMeta.width, height: imageMeta.height }}
          exporting={exporting}
          error={exportError ?? undefined}
          onClose={() => !exporting && setExportOpen(false)}
          onExport={handleExport}
        />
      )}
    </div>
  );
}
