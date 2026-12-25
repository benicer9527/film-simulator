import { describe, expect, it } from 'vitest';
import { readExifOrientation } from '../../src/features/image/exif';

/** Builds a minimal JPEG header with a single EXIF Orientation tag. */
function makeJpegWithOrientation(orientation: number): Uint8Array {
  const bytes: number[] = [0xff, 0xd8, 0xff, 0xe1];
  const tiff = [
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00, // "Exif\0\0"
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00, // II, 42, IFD0 @ 8
    0x01,
    0x00, // 1 entry
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00, // tag 0x0112, SHORT, count 1
    orientation,
    0x00,
    0x00,
    0x00, // value
    0x00,
    0x00,
    0x00,
    0x00, // next IFD = 0
  ];
  const len = 2 + tiff.length;
  bytes.push((len >> 8) & 0xff, len & 0xff, ...tiff, 0xff, 0xd9);
  return new Uint8Array(bytes);
}

describe('readExifOrientation', () => {
  it('reads orientation 1..8 from a JPEG APP1 Exif segment', () => {
    for (let o = 1; o <= 8; o++) {
      expect(readExifOrientation(makeJpegWithOrientation(o))).toBe(o);
    }
  });

  it('returns 1 for non-JPEG / missing EXIF / invalid orientation', () => {
    expect(readExifOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1);
    expect(readExifOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBe(1);
    expect(readExifOrientation(makeJpegWithOrientation(99))).toBe(1);
  });
});
