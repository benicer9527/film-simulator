import { describe, expect, it } from 'vitest';
import { index3D, parseCube } from '../../src/engine/lut/parseCube';
import {
  makeIdentityLut,
  makeInvertLut,
  makeNonDefaultDomainLut,
  makeSwapRBLut,
  serializeCube,
} from '../../src/engine/lut/generators';
import { CubeParseError } from '../../src/engine/lut/types';

describe('parseCube', () => {
  it('parses an identity LUT with exact values', () => {
    const expected = makeIdentityLut(2);
    const parsed = parseCube(serializeCube(expected));
    expect(parsed.size).toBe(2);
    expect(parsed.domainMin).toEqual([0, 0, 0]);
    expect(parsed.domainMax).toEqual([1, 1, 1]);
    expect(parsed.title).toBe('Identity');
    expect(Array.from(parsed.data)).toEqual(Array.from(expected.data));
  });

  it('parses an invert LUT', () => {
    const expected = makeInvertLut(2);
    const parsed = parseCube(serializeCube(expected));
    expect(Array.from(parsed.data)).toEqual(Array.from(expected.data));
  });

  it('parses a non-default DOMAIN LUT', () => {
    const expected = makeNonDefaultDomainLut(3);
    const parsed = parseCube(serializeCube(expected));
    expect(parsed.domainMin).toEqual([0.1, 0.2, 0.3]);
    expect(parsed.domainMax).toEqual([0.9, 0.8, 0.7]);
    for (let i = 0; i < expected.data.length; i++) {
      expect(parsed.data[i]).toBeCloseTo(expected.data[i], 5);
    }
  });

  it('is case-insensitive for keywords and strips # comments / blank lines', () => {
    const text = [
      '# a comment',
      '  title "My Film"   # trailing comment',
      'lut_3d_size 2',
      'domain_min 0.0 0.0 0.0',
      'domain_max 1.0 1.0 1.0',
      '',
      '0 0 0',
      '1 0 0',
      '0 1 0',
      '1 1 0',
      '0 0 1',
      '1 0 1',
      '0 1 1',
      '1 1 1',
    ].join('\n');
    const lut = parseCube(text);
    expect(lut.title).toBe('My Film');
    expect(lut.size).toBe(2);
    expect(Array.from(lut.data)).toEqual(Array.from(makeIdentityLut(2).data));
  });

  it('uses R-fastest / B-slowest data order (proved by channel-swap LUT)', () => {
    const swap = makeSwapRBLut(2);
    const parsed = parseCube(serializeCube(swap));
    expect(Array.from(parsed.data)).toEqual(Array.from(swap.data));
    // For (r=1,g=0,b=0) the swapped LUT must output (b=0, g=0, r=1) = (0,0,1)
    const idx = index3D(1, 0, 0, 2);
    expect(Array.from(parsed.data.slice(idx, idx + 3))).toEqual([0, 0, 1]);
    // For (r=0,g=0,b=1) it must output (1,0,0)
    const idx2 = index3D(0, 0, 1, 2);
    expect(Array.from(parsed.data.slice(idx2, idx2 + 3))).toEqual([1, 0, 0]);
  });
});

describe('parseCube error handling', () => {
  const identity = serializeCube(makeIdentityLut(2)).trim().split('\n');
  const dataLines = identity.slice(identity.findIndex((l) => l.startsWith('LUT_3D_SIZE')) + 3);

  const expectError = (text: string, pattern: RegExp) => {
    expect(() => parseCube(text)).toThrow(CubeParseError);
    expect(() => parseCube(text)).toThrow(pattern);
  };

  it('rejects missing LUT_3D_SIZE', () => {
    expectError(dataLines.join('\n'), /Missing LUT_3D_SIZE/);
  });

  it('rejects invalid sizes', () => {
    for (const bad of ['1', '66', '2.5', 'abc']) {
      expectError(`LUT_3D_SIZE ${bad}\n${dataLines.join('\n')}`, /LUT_3D_SIZE must be an integer/);
    }
  });

  it('rejects missing or extra data values', () => {
    expectError('LUT_3D_SIZE 2\n0 0 0', /Expected 24 values.*got 3/);
    expectError(
      `LUT_3D_SIZE 2\n${[...dataLines, '0.1 0.2 0.3'].join('\n')}`,
      /Expected 24 values.*got 27/,
    );
  });

  it('rejects non-numeric / non-finite data', () => {
    expectError('LUT_3D_SIZE 2\n0 0 foo', /Expected 3 finite numbers/);
    expectError('LUT_3D_SIZE 2\nNaN 0 0', /Expected 3 finite numbers/);
    expectError('LUT_3D_SIZE 2\nInfinity 0 0', /Expected 3 finite numbers/);
  });

  it('rejects 1D and combined LUTs explicitly', () => {
    expectError('LUT_1D_SIZE 2\n0 0 0', /Unsupported 1D \/ combined LUT/);
    expectError('LUT_1D_SIZE 2\nLUT_3D_SIZE 2', /Unsupported 1D \/ combined LUT/);
  });

  it('rejects invalid DOMAIN ranges', () => {
    expectError(
      'LUT_3D_SIZE 2\nDOMAIN_MIN 1 0 0\nDOMAIN_MAX 0 1 1',
      /DOMAIN_MIN must be < DOMAIN_MAX/,
    );
    expectError('LUT_3D_SIZE 2\nDOMAIN_MIN 0 0\nDOMAIN_MAX 1 1 1', /requires 3 finite numbers/);
  });

  it('rejects duplicate LUT_3D_SIZE and unknown LUT keywords', () => {
    expectError('LUT_3D_SIZE 2\nLUT_3D_SIZE 2', /Duplicate LUT_3D_SIZE/);
    expectError('LUT_3D_SIZE 2\nLUT_3D_INPUT_RANGE 0 1', /Unsupported LUT keyword/);
  });
});
