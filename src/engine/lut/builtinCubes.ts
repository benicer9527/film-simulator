import { parseCube } from './parseCube';
import type { CubeLut } from './types';

export interface BuiltinCubeSpec {
  id: string;
  name: string;
  description: string;
  fileName: string;
  lut: CubeLut;
}

export interface BuiltinCubeError {
  fileName: string;
  message: string;
}

/** Bad files are reported here instead of crashing the whole app. */
export const BUILTIN_CUBE_ERRORS: BuiltinCubeError[] = [];

/**
 * Vite inlines every `.cube` in `./builtin-cubes/` as a raw string at build time.
 * Drop your own 3D `.cube` files into that folder to turn them into built-in
 * filters — no code changes, no network requests, nothing leaves the device.
 * Add/rename/remove files then restart `npm run dev` (or rebuild) so Vite
 * refreshes the glob.
 */
const cubeFiles = import.meta.glob('./builtin-cubes/*.cube', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function slugify(name: string): string {
  return (
    name
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'lut'
  );
}

const usedIds = new Set<string>();

function uniqueId(baseName: string): string {
  const base = `builtin-cube:${slugify(baseName)}`;
  let id = base;
  let n = 2;
  while (usedIds.has(id)) {
    id = `${base}-${n++}`;
  }
  usedIds.add(id);
  return id;
}

export const BUILTIN_CUBE_SPECS: BuiltinCubeSpec[] = Object.entries(cubeFiles)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([path, text]) => {
    const fileName = path.split('/').pop() ?? path;
    const baseName = fileName.replace(/\.cube$/i, '');
    try {
      const lut = parseCube(text);
      const spec: BuiltinCubeSpec = {
        id: uniqueId(baseName),
        name: lut.title || baseName,
        description: `内置 .cube LUT · ${fileName} · ${lut.size}³`,
        fileName,
        lut,
      };
      return [spec];
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      BUILTIN_CUBE_ERRORS.push({ fileName, message });
      console.warn(`[film-simulator] 内置 LUT 解析失败 ${fileName}: ${message}`);
      return [];
    }
  });

const byId = new Map(BUILTIN_CUBE_SPECS.map((spec) => [spec.id, spec.lut]));

/** Look up a pre-parsed built-in `.cube` LUT by id. */
export function getBuiltinCubeLut(id: string): CubeLut | null {
  return byId.get(id) ?? null;
}
