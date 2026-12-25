import { clamp01 } from '../color/pipeline';
import { index3D } from './parseCube';
import type { CubeLut } from './types';

export type LutColorFn = (r: number, g: number, b: number) => [number, number, number];

/** Build a CubeLut from a color transform over normalized grid coordinates [0,1]^3. */
export function makeLut(
  size: number,
  fn: LutColorFn,
  options: {
    title?: string;
    domainMin?: [number, number, number];
    domainMax?: [number, number, number];
  } = {},
): CubeLut {
  const data = new Float32Array(size * size * size * 3);
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const idx = index3D(r, g, b, size);
        const [rr, gg, bb] = fn(r / (size - 1), g / (size - 1), b / (size - 1));
        data[idx] = clamp01(rr);
        data[idx + 1] = clamp01(gg);
        data[idx + 2] = clamp01(bb);
      }
    }
  }
  return {
    title: options.title,
    size,
    domainMin: options.domainMin ?? [0, 0, 0],
    domainMax: options.domainMax ?? [1, 1, 1],
    data,
  };
}

/** Serialize to a valid .cube file (R fastest, G next, B slowest). */
export function serializeCube(lut: CubeLut): string {
  const { size, data, domainMin, domainMax } = lut;
  const lines: string[] = [];
  if (lut.title) lines.push(`TITLE "${lut.title}"`);
  lines.push(`LUT_3D_SIZE ${size}`);
  lines.push(`DOMAIN_MIN ${domainMin.join(' ')}`);
  lines.push(`DOMAIN_MAX ${domainMax.join(' ')}`);
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const idx = index3D(r, g, b, size);
        lines.push(
          `${data[idx].toFixed(6)} ${data[idx + 1].toFixed(6)} ${data[idx + 2].toFixed(6)}`,
        );
      }
    }
  }
  return lines.join('\n') + '\n';
}

// ---- Deterministic fixtures (also used by the test suite) ----

export const makeIdentityLut = (size = 2): CubeLut =>
  makeLut(size, (r, g, b) => [r, g, b], { title: 'Identity' });

export const makeInvertLut = (size = 2): CubeLut =>
  makeLut(size, (r, g, b) => [1 - r, 1 - g, 1 - b], { title: 'Invert' });

/** Swaps R and B channels: proves the R-fastest / B-slowest index order. */
export const makeSwapRBLut = (size = 2): CubeLut =>
  makeLut(size, (r, g, b) => [b, g, r], { title: 'Swap RB' });

/** Identity within a non-default domain: sampling v yields v back. */
export const makeNonDefaultDomainLut = (size = 2): CubeLut => {
  const domainMin: [number, number, number] = [0.1, 0.2, 0.3];
  const domainMax: [number, number, number] = [0.9, 0.8, 0.7];
  return makeLut(
    size,
    (r, g, b) => [
      domainMin[0] + r * (domainMax[0] - domainMin[0]),
      domainMin[1] + g * (domainMax[1] - domainMin[1]),
      domainMin[2] + b * (domainMax[2] - domainMin[2]),
    ],
    { title: 'Non-default domain', domainMin, domainMax },
  );
};
