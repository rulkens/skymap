/**
 * DustExtinctionUniforms WESL↔packer parity: the packer writes by hand-literal float index, so a
 * field added or reordered in `io.wesl` would shift every later field silently. Lays the struct out
 * from the shader and checks a distinct sentinel per field lands at its offset.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  DUST_EXTINCTION_UNIFORM_BYTES,
  packDustExtinctionUniforms,
} from '../../../../../src/layers/interstellarDust/extinction/render/packDustExtinctionUniforms';
import { weslStructLayout } from '../../../../helpers/wesl/weslStructLayout';

const io = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/dustExtinction/io.wesl'),
  'utf-8',
);

describe('DustExtinctionUniforms layout', () => {
  it('every field the WGSL struct declares lands at its offset', () => {
    const struct = weslStructLayout(io, 'DustExtinctionUniforms', 'uniform');
    const invViewProj = Array.from({ length: 16 }, (_, i) => 100 + i);
    const invModelMatrix = Array.from({ length: 16 }, (_, i) => 200 + i);
    const levelMax = [5, 6, 7, 8] as const;
    const out = new Float32Array(DUST_EXTINCTION_UNIFORM_BYTES / 4);
    packDustExtinctionUniforms(out, {
      invViewProj,
      invModelMatrix,
      cameraPosWorld: [301, 302, 303],
      pxPerRad: 304,
      levelMax,
      baseLevel: 1,
      baseVoxelMpc: 305,
      steps: 306,
      densityScale: 307,
    });
    // Base level 1 holds pyramid levels 1..3 in mips 0..2; the region reads level 0.
    const sentinels: Record<string, ArrayLike<number>> = {
      invViewProj,
      invModelMatrix,
      cameraPosWorld: [301, 302, 303],
      pxPerRad: [304],
      mipLogPeaks: [Math.log1p(6), Math.log1p(7), Math.log1p(8), 0],
      regionLogPeak: [Math.log1p(5)],
      baseVoxelMpc: [305],
      steps: [306],
      densityScale: [307],
    };
    expect(struct.fields.map((f) => f.name)).toEqual(Object.keys(sentinels));
    for (const { name, offset } of struct.fields) {
      const expected = sentinels[name]!;
      const at = offset / 4;
      expect(Array.from(out.subarray(at, at + expected.length)), name).toEqual(
        Array.from(expected, (v) => Math.fround(v)),
      );
    }
    expect(struct.size).toBe(DUST_EXTINCTION_UNIFORM_BYTES);
  });
});
