/**
 * The window's fragment code (eye/tissueWindow.wesl) reads `EyeTissueWindow` while
 * `writeTissueWindow` packs it by float offset: a moved field would open the retina from garbage.
 * The bounds sphere is the shader's early out, so a sphere short of the window cuts its edge off.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { EyeTissueWindow } from '../../../../../../src/layers/eye/globe/@types/tissueWindow/EyeTissueWindow';
import {
  TISSUE_WINDOW_BOUNDS_FLOATS,
  TISSUE_WINDOW_BYTES,
  TISSUE_WINDOW_LOOK_FLOATS,
  TISSUE_WINDOW_MAX_POINTS,
  TISSUE_WINDOW_PATH_FLOATS,
  TISSUE_WINDOW_REACH_FLOATS,
} from '../../../../../../src/layers/eye/globe/data/tissueWindow/tissueWindowLayout.constants';
import { writeTissueWindow } from '../../../../../../src/layers/eye/globe/utils/tissueWindow/writeTissueWindow';
import { weslStructLayout } from '../../../../../helpers/wesl/weslStructLayout';

const wesl = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/eye/tissueWindow.wesl'),
  'utf-8',
);
const WINDOW: EyeTissueWindow = {
  pathMm: [
    [1, 0, -23],
    [0, 0, -23.2],
  ],
  openMm: 0.03,
  closedMm: 0.07,
  clearMm: 0.4,
  behindMm: 0.02,
  glass: 0.15,
};

it('packs the fields where the struct declares them', () => {
  const struct = weslStructLayout(wesl, 'EyeTissueWindow', 'uniform');
  expect(struct.size).toBe(TISSUE_WINDOW_BYTES);
  expect(Object.fromEntries(struct.fields.map(({ name, offset }) => [name, offset / 4]))).toEqual({
    look: TISSUE_WINDOW_LOOK_FLOATS,
    reach: TISSUE_WINDOW_REACH_FLOATS,
    bounds: TISSUE_WINDOW_BOUNDS_FLOATS,
    path: TISSUE_WINDOW_PATH_FLOATS,
  });
  expect(wesl).toContain(`array<vec4<f32>, ${TISSUE_WINDOW_MAX_POINTS}>`);
});

it('writes each value to its lane and ends the path with w = 0', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4).fill(9);
  writeTissueWindow(out, WINDOW);
  const at = (offset: number) => Array.from(out.subarray(offset, offset + 4));
  expect(at(TISSUE_WINDOW_LOOK_FLOATS)).toEqual([Math.fround(0.15), 0, 0, 0]);
  expect(at(TISSUE_WINDOW_REACH_FLOATS)).toEqual([0.03, 0.07, 0.4, 0.02].map(Math.fround));
  expect(at(TISSUE_WINDOW_PATH_FLOATS)).toEqual([1, 0, -23, 1]);
  expect(at(TISSUE_WINDOW_PATH_FLOATS + 4)).toEqual([0, 0, Math.fround(-23.2), 1]);
  expect(at(TISSUE_WINDOW_PATH_FLOATS + 8)).toEqual([0, 0, 0, 0]);
});

it('bounds every point the window can reach: the clear reach round each path point', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4);
  writeTissueWindow(out, WINDOW);
  const [cx, cy, cz, radius] = out.subarray(
    TISSUE_WINDOW_BOUNDS_FLOATS,
    TISSUE_WINDOW_BOUNDS_FLOATS + 4,
  );
  const reach = (x: number, y: number, z: number) => Math.hypot(x - cx!, y - cy!, z - cz!);
  expect(reach(1 + 0.4, 0, -23)).toBeLessThanOrEqual(radius!);
  expect(reach(0, 0, -23.2 - 0.4)).toBeLessThanOrEqual(radius!);
  expect(radius).toBeLessThan(1.5);
});

it('writes no window as all zero, which the shader reads as shut everywhere', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4).fill(9);
  writeTissueWindow(out, null);
  expect(out.every((value) => value === 0)).toBe(true);
});
