/**
 * Generates deterministic .cube fixtures and distributable built-in LUTs.
 * Run with: bun scripts/generate-luts.ts
 * All generated files are self-authored (MIT), see docs/lut-licenses.md.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BUILTIN_LUTS, buildBuiltinLut } from '../src/engine/lut/builtinLuts';
import {
  makeIdentityLut,
  makeInvertLut,
  makeNonDefaultDomainLut,
  makeSwapRBLut,
  serializeCube,
} from '../src/engine/lut/generators';

const root = resolve(import.meta.dir, '..');
const fixtureDir = resolve(root, 'tests/fixtures/luts');
const publicDir = resolve(root, 'public/luts');

const fixtures: Record<string, string> = {
  'identity.cube': serializeCube(makeIdentityLut(2)),
  'invert.cube': serializeCube(makeInvertLut(2)),
  'swap-rb.cube': serializeCube(makeSwapRBLut(2)),
  'non-default-domain.cube': serializeCube(makeNonDefaultDomainLut(2)),
  'broken-1d.cube': '# intentionally invalid: 1D LUT\nLUT_1D_SIZE 2\n0 0 0\n1 1 1\n',
  'broken-missing-data.cube': '# intentionally invalid: missing data\nLUT_3D_SIZE 2\n0 0 0\n',
};
for (const [name, text] of Object.entries(fixtures)) {
  writeFileSync(resolve(fixtureDir, name), text, 'utf8');
}

for (const spec of BUILTIN_LUTS) {
  const lut = buildBuiltinLut(spec.id)!;
  writeFileSync(resolve(publicDir, `${spec.id}.cube`), serializeCube(lut), 'utf8');
}

console.log(
  `Generated ${Object.keys(fixtures).length} fixtures and ${BUILTIN_LUTS.length} built-in LUTs.`,
);
