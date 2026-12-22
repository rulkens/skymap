import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  BAND_DYE_REACH_TEXELS,
  BAND_FINE_CELLS,
  BAND_MAX_VORTICES,
} from '../../../../../src/layers/aurora/band/data/auroraBand.constants';

import {
  LINE_WORKGROUP,
  WORKGROUP,
} from '../../../../../src/layers/aurora/bandBake/data/bandBake.constants';

const SHADERS = resolve(__dirname, '../../../../../src/services/gpu/shaders/aurora');
const constantsOf = (file: string): Record<string, number> =>
  Object.fromEntries(
    [
      ...readFileSync(resolve(SHADERS, file), 'utf8').matchAll(
        /const\s+(\w+)\s*:\s*u32\s*=\s*(\d+)u\s*;/g,
      ),
    ].map(([, name, value]) => [name!, Number(value)]),
  );

describe('band shader constants', () => {
  // The vortex list is a fixed array in two uniform blocks; a longer TS cap would write past it.
  it('hold as many vortices as the seed may carry', () => {
    expect(constantsOf('io.wesl').MAX_VORTICES).toBe(BAND_MAX_VORTICES);
  });

  // The bake writes the distance to the dye over this reach, on a grid this much finer than
  // the band's, and the march reads both back: a mismatch has rays skip into the dye.
  it('scale the distance to the dye as the bake wrote it', () => {
    const io = readFileSync(resolve(SHADERS, 'io.wesl'), 'utf8');
    const constant = (name: string): number =>
      Number(new RegExp(`const ${name}: f32 = ([\\d.]+);`).exec(io)![1]);
    expect(constant('DYE_REACH_TEXELS')).toBe(BAND_DYE_REACH_TEXELS);
    expect(constant('FINE_CELLS')).toBe(BAND_FINE_CELLS);
  });

  // The baker counts its dispatches from these; too small a count leaves cells unbaked.
  it('have the workgroup sizes the baker dispatches by', () => {
    const constants = constantsOf('bandBake/io.wesl');
    expect(constants.WORKGROUP).toBe(WORKGROUP);
    expect(constants.LINE_WORKGROUP).toBe(LINE_WORKGROUP);
  });
});
