import { clamp01, mixChannel, normalizeToDomain } from '../color/pipeline';
import { index3D } from '../lut/parseCube';
import type { CubeLut } from '../lut/types';

export type Rgb = [number, number, number];

/**
 * CPU reference implementation of a 3D LUT lookup with trilinear interpolation.
 * Used to validate the WebGL2 shader (see tests/unit/render-invariants.test.ts).
 */
export function sampleLut(lut: CubeLut, r: number, g: number, b: number): Rgb {
  const { size, domainMin, domainMax, data } = lut;
  const x = normalizeToDomain(r, domainMin[0], domainMax[0]) * (size - 1);
  const y = normalizeToDomain(g, domainMin[1], domainMax[1]) * (size - 1);
  const z = normalizeToDomain(b, domainMin[2], domainMax[2]) * (size - 1);

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const x1 = Math.min(x0 + 1, size - 1);
  const y1 = Math.min(y0 + 1, size - 1);
  const z1 = Math.min(z0 + 1, size - 1);
  const fx = x - x0;
  const fy = y - y0;
  const fz = z - z0;

  const out: Rgb = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c000 = data[index3D(x0, y0, z0, size) + c];
    const c100 = data[index3D(x1, y0, z0, size) + c];
    const c010 = data[index3D(x0, y1, z0, size) + c];
    const c110 = data[index3D(x1, y1, z0, size) + c];
    const c001 = data[index3D(x0, y0, z1, size) + c];
    const c101 = data[index3D(x1, y0, z1, size) + c];
    const c011 = data[index3D(x0, y1, z1, size) + c];
    const c111 = data[index3D(x1, y1, z1, size) + c];

    const c00 = c000 + (c100 - c000) * fx;
    const c10 = c010 + (c110 - c010) * fx;
    const c01 = c001 + (c101 - c001) * fx;
    const c11 = c011 + (c111 - c011) * fx;
    const c0 = c00 + (c10 - c00) * fy;
    const c1 = c01 + (c11 - c01) * fy;
    out[c] = c0 + (c1 - c0) * fz;
  }
  return out;
}

/** Full CPU pipeline: domain map -> 3D LUT -> strength blend, alpha passthrough. */
export function applyLutToPixel(lut: CubeLut, rgb: Rgb, strength: number): Rgb {
  const s = clamp01(strength);
  const mapped = sampleLut(lut, rgb[0], rgb[1], rgb[2]);
  return [
    clamp01(mixChannel(rgb[0], mapped[0], s)),
    clamp01(mixChannel(rgb[1], mapped[1], s)),
    clamp01(mixChannel(rgb[2], mapped[2], s)),
  ];
}
