import { CubeParseError, type CubeLut } from './types';

const MIN_SIZE = 2;
const MAX_SIZE = 65;
const DEFAULT_DOMAIN_MIN: [number, number, number] = [0, 0, 0];
const DEFAULT_DOMAIN_MAX: [number, number, number] = [1, 1, 1];

/**
 * Parses the supported 3D `.cube` subset. Anything outside the subset (1D LUT,
 * combined 1D+3D LUT, malformed numbers, wrong data count) throws CubeParseError
 * rather than silently producing wrong colors.
 */
export function parseCube(text: string): CubeLut {
  let title: string | undefined;
  let size: number | undefined;
  let domainMin: [number, number, number] = [...DEFAULT_DOMAIN_MIN];
  let domainMax: [number, number, number] = [...DEFAULT_DOMAIN_MAX];
  const values: number[] = [];

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    // Strip # comments and surrounding whitespace.
    const raw = lines[i].split('#', 1)[0].trim();
    if (raw === '') continue;

    // Keywords are case-insensitive; check the first token.
    const firstSpace = raw.search(/\s/);
    const keyword = (firstSpace === -1 ? raw : raw.slice(0, firstSpace)).toUpperCase();
    const rest = firstSpace === -1 ? '' : raw.slice(firstSpace + 1).trim();

    if (keyword === 'TITLE') {
      // .cube TITLE is conventionally wrapped in double quotes.
      title = rest.replace(/^"(.*)"$/, '$1');
      continue;
    }
    if (keyword === 'LUT_3D_SIZE') {
      if (size !== undefined) {
        throw new CubeParseError('Duplicate LUT_3D_SIZE', lineNo);
      }
      const n = Number(rest);
      if (!Number.isInteger(n) || n < MIN_SIZE || n > MAX_SIZE) {
        throw new CubeParseError(
          `LUT_3D_SIZE must be an integer between ${MIN_SIZE} and ${MAX_SIZE}, got "${rest}"`,
          lineNo,
        );
      }
      size = n;
      continue;
    }
    if (keyword === 'DOMAIN_MIN' || keyword === 'DOMAIN_MAX') {
      const triple = parseTriple(rest);
      if (!triple) {
        throw new CubeParseError(`${keyword} requires 3 finite numbers`, lineNo);
      }
      if (keyword === 'DOMAIN_MIN') domainMin = triple;
      else domainMax = triple;
      continue;
    }
    if (keyword.startsWith('LUT_1D') || keyword === 'LUT_1D_SIZE') {
      throw new CubeParseError(
        `Unsupported 1D / combined LUT keyword "${keyword}": only pure 3D LUTs are supported`,
        lineNo,
      );
    }
    if (keyword.startsWith('LUT_')) {
      throw new CubeParseError(`Unsupported LUT keyword "${keyword}"`, lineNo);
    }

    // Data line: exactly 3 finite numbers.
    const triple = parseTriple(raw);
    if (!triple) {
      throw new CubeParseError(`Expected 3 finite numbers, got "${raw}"`, lineNo);
    }
    values.push(triple[0], triple[1], triple[2]);
  }

  if (size === undefined) {
    throw new CubeParseError('Missing LUT_3D_SIZE');
  }
  for (let c = 0; c < 3; c++) {
    if (!Number.isFinite(domainMin[c]) || !Number.isFinite(domainMax[c])) {
      throw new CubeParseError('DOMAIN_MIN / DOMAIN_MAX must be finite numbers');
    }
    if (domainMin[c] >= domainMax[c]) {
      throw new CubeParseError(`DOMAIN_MIN must be < DOMAIN_MAX for channel ${c}`);
    }
  }

  const expected = size * size * size * 3;
  if (values.length !== expected) {
    throw new CubeParseError(
      `Expected ${expected} values for LUT_3D_SIZE ${size}, got ${values.length}`,
    );
  }

  return {
    title,
    size,
    domainMin,
    domainMax,
    data: new Float32Array(values),
  };
}

function parseTriple(s: string): [number, number, number] | null {
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return [nums[0], nums[1], nums[2]];
}

/** Linear index into CubeLut.data for (r, g, b) in [0, size-1]. R fastest, B slowest. */
export function index3D(r: number, g: number, b: number, size: number): number {
  return (r + g * size + b * size * size) * 3;
}
