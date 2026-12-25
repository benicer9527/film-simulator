import { describe, expect, it } from 'vitest';
import { applyLutToPixel, sampleLut } from '../../src/engine/reference/trilinear';
import {
  makeIdentityLut,
  makeInvertLut,
  makeNonDefaultDomainLut,
  makeSwapRBLut,
} from '../../src/engine/lut/generators';
import type { Rgb } from '../../src/engine/reference/trilinear';

const samples: Rgb[] = [
  [0, 0, 0],
  [1, 1, 1],
  [0.5, 0.5, 0.5],
  [0.2, 0.7, 0.4],
  [0.93, 0.11, 0.62],
  [0.03, 0.98, 0.25],
];

describe('render invariants (CPU reference)', () => {
  it('identity LUT outputs ≈ input', () => {
    const lut = makeIdentityLut(5);
    for (const rgb of samples) {
      const out = applyLutToPixel(lut, rgb, 1);
      out.forEach((v, c) => expect(v).toBeCloseTo(rgb[c], 5));
    }
  });

  it('strength 0 => pure original; strength 1 => pure LUT effect', () => {
    const lut = makeInvertLut(4);
    for (const rgb of samples) {
      const at0 = applyLutToPixel(lut, rgb, 0);
      at0.forEach((v, c) => expect(v).toBeCloseTo(rgb[c], 5));

      const at1 = applyLutToPixel(lut, rgb, 1);
      const pureLut = sampleLut(lut, ...rgb);
      at1.forEach((v, c) => expect(v).toBeCloseTo(pureLut[c], 5));
    }
  });

  it('strength is clamped to [0, 1]', () => {
    const lut = makeInvertLut(2);
    expect(applyLutToPixel(lut, [0.3, 0.4, 0.5], -5)).toEqual([0.3, 0.4, 0.5]);
    expect(applyLutToPixel(lut, [0.3, 0.4, 0.5], 5)).toEqual(
      applyLutToPixel(lut, [0.3, 0.4, 0.5], 1),
    );
  });

  it('channel-swap LUT proves the index order (R/B swapped)', () => {
    const lut = makeSwapRBLut(9);
    for (const rgb of samples) {
      const out = applyLutToPixel(lut, rgb, 1);
      expect(out[0]).toBeCloseTo(rgb[2], 5);
      expect(out[1]).toBeCloseTo(rgb[1], 5);
      expect(out[2]).toBeCloseTo(rgb[0], 5);
    }
  });

  it('non-default DOMAIN maps correctly and clamps out-of-range values', () => {
    const lut = makeNonDefaultDomainLut(9);
    const inside: Rgb = [0.5, 0.5, 0.5];
    applyLutToPixel(lut, inside, 1).forEach((v, c) => expect(v).toBeCloseTo(inside[c], 4));
    // Below domainMin[0]=0.1 -> clamps to lower edge; above domainMax[2]=0.7 -> upper edge
    const outside = applyLutToPixel(lut, [0, 0.5, 1], 1);
    expect(outside[0]).toBeCloseTo(0.1, 4);
    expect(outside[1]).toBeCloseTo(0.5, 4);
    expect(outside[2]).toBeCloseTo(0.7, 4);
  });

  it('trilinear interpolation gives exact corner and midpoint values', () => {
    const lut = makeIdentityLut(2);
    expect(sampleLut(lut, 0, 0, 0)).toEqual([0, 0, 0]);
    expect(sampleLut(lut, 1, 0, 1)).toEqual([1, 0, 1]);
    const mid = sampleLut(lut, 0.5, 0.5, 0.5);
    mid.forEach((v) => expect(v).toBeCloseTo(0.5, 5));
  });
});
