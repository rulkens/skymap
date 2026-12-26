/**
 * Parity guard: `MARKER_RADIUS_RETUNE` is authored in `structureMarker/io.wesl`
 * (the ring quad's world radius) and mirrored in TS for label placement above
 * the ring. `?static` linking injects no values, so a test keeps the two in step.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { MARKER_RADIUS_RETUNE } from '../../../../src/layers/structure/markers/data/markerRadiusRetune';
import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

describe('structureMarker/io.wesl ↔ markerRadiusRetune.ts parity', () => {
  it('the shader factor matches the TS mirror', () => {
    const path = join(process.cwd(), 'src/services/gpu/shaders/structureMarker/io.wesl');
    const shader = weslF32Constant(readFileSync(path, 'utf-8'), 'MARKER_RADIUS_RETUNE');
    expect(shader).toBe(MARKER_RADIUS_RETUNE);
  });
});
