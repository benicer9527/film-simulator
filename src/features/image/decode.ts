import { readExifOrientation } from './exif';

export interface DecodedImage {
  /** Canvas with EXIF orientation already applied; safe to use directly as a WebGL texture source. */
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  orientation: number;
}

const MAX_EXIF_HEADER = 256 * 1024;

/**
 * Decode JPEG/PNG locally and bake EXIF orientation into a canvas.
 * No network requests; pixels never leave the browser.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  if (!/^image\/(jpeg|png)$/i.test(file.type)) {
    throw new Error('仅支持 JPEG / PNG 图片。若要处理 RAW / HEIC，请先转换为 JPEG 或 PNG。');
  }
  const header = new Uint8Array(await file.slice(0, MAX_EXIF_HEADER).arrayBuffer());
  const orientation = readExifOrientation(header);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'none' });
  } catch {
    // Fallback for browsers that do not honor the imageOrientation option.
    bitmap = await createImageBitmap(file);
  }

  try {
    const { width, height } = bitmap;
    const swap = orientation >= 5 && orientation <= 8;
    const canvas = document.createElement('canvas');
    canvas.width = swap ? height : width;
    canvas.height = swap ? width : height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 2D Canvas 上下文');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    applyOrientationTransform(ctx, orientation, width, height);
    ctx.drawImage(bitmap, 0, 0);
    return { canvas, width: canvas.width, height: canvas.height, orientation };
  } finally {
    bitmap.close();
  }
}

function applyOrientationTransform(
  ctx: CanvasRenderingContext2D,
  orientation: number,
  width: number,
  height: number,
): void {
  switch (orientation) {
    case 2:
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      break;
    case 3:
      ctx.translate(width, height);
      ctx.rotate(Math.PI);
      break;
    case 4:
      ctx.translate(0, height);
      ctx.scale(1, -1);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, height, width);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width);
      break;
    default:
      break;
  }
}
