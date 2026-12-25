/**
 * A 3D .cube LUT in standard "R fastest, G next, B slowest" order.
 * See docs/cube-format.md for the supported subset.
 */
export interface CubeLut {
  title?: string;
  size: number; // LUT_3D_SIZE
  domainMin: [number, number, number]; // default [0, 0, 0]
  domainMax: [number, number, number]; // default [1, 1, 1]
  data: Float32Array; // size^3 * 3
}

export class CubeParseError extends Error {
  readonly line?: number;

  constructor(message: string, line?: number) {
    super(line === undefined ? message : `Line ${line}: ${message}`);
    this.name = 'CubeParseError';
    this.line = line;
  }
}
