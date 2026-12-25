import type { CubeLut } from '../../engine/lut/types';
import { WebGL2Renderer } from '../../engine/renderer/WebGL2Renderer';
import type { DecodedImage } from '../image/decode';
import { computeExportSize, type Size } from '../image/geometry';

export type ExportFormat = 'jpeg' | 'png';

export interface ExportOptions {
  format: ExportFormat;
  quality: number; // 0..1, JPEG only
  maxEdge: number | null; // null = original size
}

export interface ExportResult {
  blob: Blob;
  width: number;
  height: number;
  filename: string;
}

// Rough ceiling for a single RGBA canvas buffer (512 MiB).
const MAX_EXPORT_BYTES = 512 * 1024 * 1024;
const MAX_CANVAS_EDGE = 16384;

/**
 * Export uses the exact same WebGL2 shader/uniform pipeline as preview, but on a
 * separate offscreen renderer fed by the ORIGINAL-size decoded canvas.
 * Exported files do NOT carry original EXIF / ICC metadata.
 */
export async function exportImage(
  image: DecodedImage,
  lut: CubeLut,
  strength: number,
  options: ExportOptions,
): Promise<ExportResult> {
  const size = computeExportSize({ width: image.width, height: image.height }, options.maxEdge);
  const caps = getCapabilities();
  if (size.width > MAX_CANVAS_EDGE || size.height > MAX_CANVAS_EDGE) {
    throw new Error(
      `导出尺寸 ${size.width}×${size.height} 超过浏览器画布上限 ${MAX_CANVAS_EDGE}px，请缩小导出尺寸。`,
    );
  }
  if (size.width > caps.maxTextureSize || size.height > caps.maxTextureSize) {
    throw new Error(
      `导出尺寸 ${size.width}×${size.height} 超过 GPU 纹理上限 ${caps.maxTextureSize}px，请缩小导出尺寸。`,
    );
  }
  if (size.width * size.height * 4 > MAX_EXPORT_BYTES) {
    throw new Error('导出图片占用内存过大，请缩小导出尺寸后再试。');
  }

  const glCanvas = document.createElement('canvas');
  const renderer = new WebGL2Renderer(glCanvas);
  try {
    renderer.setImage(image.canvas);
    renderer.setLut(lut);
    renderer.setStrength(strength);
    renderer.renderAtSize(size.width, size.height);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = size.width;
    outCanvas.height = size.height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('无法创建导出 Canvas 上下文');
    if (options.format === 'jpeg') {
      // JPEG has no alpha: fill white so transparent areas stay clean.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size.width, size.height);
    }
    ctx.drawImage(glCanvas, 0, 0);

    const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('导出编码失败，请尝试较小尺寸或 PNG 格式。'))),
        mime,
        options.format === 'jpeg' ? options.quality : undefined,
      );
    });

    const ext = options.format === 'jpeg' ? 'jpg' : 'png';
    return {
      blob,
      width: size.width,
      height: size.height,
      filename: `film-simulator-${Date.now()}.${ext}`,
    };
  } finally {
    renderer.dispose();
  }
}

let cachedCaps: { maxTextureSize: number } | null = null;
function getCapabilities() {
  if (!cachedCaps) {
    const probe = document.createElement('canvas').getContext('webgl2');
    const maxTextureSize =
      (probe?.getParameter(probe.MAX_TEXTURE_SIZE) as number | undefined) ?? 4096;
    probe?.getExtension('WEBGL_lose_context')?.loseContext();
    cachedCaps = { maxTextureSize };
  }
  return cachedCaps;
}

export function estimateExportSize(original: Size, maxEdge: number | null): Size {
  return computeExportSize(original, maxEdge);
}

export function triggerDownload(result: ExportResult): void {
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
