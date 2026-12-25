import { parseCube } from '../../engine/lut/parseCube';
import { CubeParseError, type CubeLut } from '../../engine/lut/types';

export interface LutEntry {
  id: string;
  name: string;
  lut: CubeLut;
  builtin: boolean;
  description?: string;
}

/** Parsed LUT cache: repeated filter switches never re-parse the same .cube. */
const cache = new Map<string, CubeLut>();

export function getCachedLut(id: string, loader: () => CubeLut): CubeLut {
  const hit = cache.get(id);
  if (hit) return hit;
  const lut = loader();
  cache.set(id, lut);
  return lut;
}

export function clearLutCache(): void {
  cache.clear();
}

/** Import a user-provided .cube file with clear error reporting. */
export async function importCubeFile(file: File): Promise<LutEntry> {
  if (!/\.cube$/i.test(file.name)) {
    throw new Error('请选择 .cube 格式的 3D LUT 文件。');
  }
  const text = await file.text();
  let lut: CubeLut;
  try {
    lut = parseCube(text);
  } catch (err) {
    if (err instanceof CubeParseError) {
      throw new Error(`LUT 解析失败：${err.message}`);
    }
    throw err;
  }
  const id = `user:${crypto.randomUUID()}`;
  cache.set(id, lut);
  return {
    id,
    name: lut.title || file.name.replace(/\.cube$/i, ''),
    lut,
    builtin: false,
  };
}
