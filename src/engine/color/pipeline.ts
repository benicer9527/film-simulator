/**
 * Single source of truth for color-space / gamma conventions.
 * Preview and export MUST follow the exact same pipeline.
 *
 * See docs/color-pipeline.md for the full rationale.
 */
export const COLOR_PIPELINE = {
  input: 'Browser-decoded SDR JPEG / PNG (sRGB-encoded RGB)',
  workingSpace: 'LUT encoded RGB, no extra gamma conversion',
  lut: '3D .cube (values, R fastest / G next / B slowest)',
  mix: 'final = src * (1 - strength) + lutColor * strength (in encoded RGB)',
  output: 'SDR JPEG / PNG; original EXIF / ICC metadata is NOT preserved',
} as const;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Map one channel from LUT domain into normalized [0, 1] grid coordinates. */
export function normalizeToDomain(value: number, domainMin: number, domainMax: number): number {
  return clamp01((value - domainMin) / (domainMax - domainMin));
}

/** Strength blend in the LUT's encoded RGB space. */
export function mixChannel(src: number, lut: number, strength: number): number {
  return src * (1 - strength) + lut * strength;
}
