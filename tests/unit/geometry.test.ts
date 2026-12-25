import { describe, expect, it } from 'vitest';
import { clamp01, mixChannel, normalizeToDomain } from '../../src/engine/color/pipeline';
import { computeExportSize, fitWithinMaxEdge } from '../../src/features/image/geometry';

describe('geometry', () => {
  it('scales down to fit max edge while preserving aspect ratio', () => {
    expect(fitWithinMaxEdge({ width: 4000, height: 2000 }, 1200)).toEqual({
      width: 1200,
      height: 600,
    });
    expect(fitWithinMaxEdge({ width: 100, height: 300 }, 1200)).toEqual({
      width: 100,
      height: 300,
    });
  });

  it('computeExportSize returns original when maxEdge is null', () => {
    expect(computeExportSize({ width: 1920, height: 1080 }, null)).toEqual({
      width: 1920,
      height: 1080,
    });
    expect(computeExportSize({ width: 1920, height: 1080 }, 2000)).toEqual({
      width: 1920,
      height: 1080,
    });
    expect(computeExportSize({ width: 1920, height: 1080 }, 1000)).toEqual({
      width: 1000,
      height: 563,
    });
  });
});

describe('color pipeline helpers', () => {
  it('clamps and maps domain', () => {
    expect(clamp01(-0.2)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(normalizeToDomain(0.5, 0, 1)).toBeCloseTo(0.5);
    expect(normalizeToDomain(0.5, 0.1, 0.9)).toBeCloseTo(0.5);
    expect(normalizeToDomain(0, 0.1, 0.9)).toBe(0);
    expect(normalizeToDomain(1, 0.1, 0.9)).toBe(1);
  });

  it('blends strength linearly in encoded RGB', () => {
    expect(mixChannel(0.2, 0.8, 0)).toBeCloseTo(0.2);
    expect(mixChannel(0.2, 0.8, 1)).toBeCloseTo(0.8);
    expect(mixChannel(0.2, 0.8, 0.5)).toBeCloseTo(0.5);
  });
});
