/**
 * The window's fragment code (eye/tissueWindow.wesl) reads `EyeTissueWindow` while
 * `writeTissueWindow` packs it by float offset: a moved field would open the retina from garbage.
 * The path goes in camera-relative with per-segment scalars the shader's loop builds on, so a wrong
 * one moves the window's edge. The bounds sphere is the shader's early out, so a sphere short of the
 * window cuts its edge off.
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
  TISSUE_WINDOW_SEGMENTS_FLOATS,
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
    [0, 0.5, -23.2],
  ],
  openMm: 0.03,
  closedMm: 0.07,
  clearMm: 0.4,
  behindMm: 0.02,
  glass: 0.15,
};
const CAMERA_MM = [0.5, 0.25, -22] as const;

it('packs the fields where the struct declares them', () => {
  const struct = weslStructLayout(wesl, 'EyeTissueWindow', 'uniform');
  expect(struct.size).toBe(TISSUE_WINDOW_BYTES);
  expect(Object.fromEntries(struct.fields.map(({ name, offset }) => [name, offset / 4]))).toEqual({
    look: TISSUE_WINDOW_LOOK_FLOATS,
    reach: TISSUE_WINDOW_REACH_FLOATS,
    bounds: TISSUE_WINDOW_BOUNDS_FLOATS,
    path: TISSUE_WINDOW_PATH_FLOATS,
    segments: TISSUE_WINDOW_SEGMENTS_FLOATS,
  });
  expect(wesl.match(new RegExp(`array<vec4<f32>, ${TISSUE_WINDOW_MAX_POINTS}>`, 'g'))).toHaveLength(
    2,
  );
});

it('writes the look, the point count and the reaches to their lanes', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4).fill(9);
  writeTissueWindow(out, WINDOW, CAMERA_MM);
  const at = (offset: number) => Array.from(out.subarray(offset, offset + 4));
  expect(at(TISSUE_WINDOW_LOOK_FLOATS)).toEqual([Math.fround(0.15), 3, 0, 0]);
  expect(at(TISSUE_WINDOW_REACH_FLOATS)).toEqual([0.03, 0.07, 0.4, 0.02].map(Math.fround));
});

it('writes each point camera-relative with its squared length, and each segment its scalars', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4).fill(9);
  writeTissueWindow(out, WINDOW, CAMERA_MM);
  const at = (offset: number) => Array.from(out.subarray(offset, offset + 4));
  const relative = WINDOW.pathMm.map((point) =>
    point.map((value, axis) => value - CAMERA_MM[axis]!),
  );
  relative.forEach((q, index) => {
    const lane = at(TISSUE_WINDOW_PATH_FLOATS + 4 * index);
    q.forEach((value, axis) => expect(lane[axis]).toBeCloseTo(value, 5));
    expect(lane[3]).toBeCloseTo(
      q.reduce((sum, value) => sum + value * value, 0),
      5,
    );
  });
  for (let index = 0; index + 1 < relative.length; index++) {
    const [start, end] = [relative[index]!, relative[index + 1]!];
    const along = end.map((value, axis) => value - start[axis]!);
    const alongSq = along.reduce((sum, value) => sum + value * value, 0);
    const [lengthSq, startDotAlong, inverseLengthSq] = at(
      TISSUE_WINDOW_SEGMENTS_FLOATS + 4 * index,
    );
    expect(lengthSq).toBeCloseTo(alongSq, 5);
    expect(startDotAlong).toBeCloseTo(
      start.reduce((sum, value, axis) => sum + value * along[axis]!, 0),
      5,
    );
    expect(inverseLengthSq).toBeCloseTo(1 / alongSq, 4);
  }
  expect(at(TISSUE_WINDOW_PATH_FLOATS + 4 * 3)).toEqual([0, 0, 0, 0]);
  expect(at(TISSUE_WINDOW_SEGMENTS_FLOATS + 4 * 2)).toEqual([0, 0, 0, 0]);
});

it('bounds every point the window can reach: the clear reach round each path point', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4);
  writeTissueWindow(out, WINDOW, CAMERA_MM);
  const [cx, cy, cz, radius] = out.subarray(
    TISSUE_WINDOW_BOUNDS_FLOATS,
    TISSUE_WINDOW_BOUNDS_FLOATS + 4,
  );
  const reach = (x: number, y: number, z: number) => Math.hypot(x - cx!, y - cy!, z - cz!);
  expect(reach(1 + 0.4, 0, -23)).toBeLessThanOrEqual(radius!);
  expect(reach(0, 0.5 + 0.4, -23.2)).toBeLessThanOrEqual(radius!);
  expect(radius).toBeLessThan(1.5);
});

it('writes no window as all zero, which the shader reads as shut everywhere', () => {
  const out = new Float32Array(TISSUE_WINDOW_BYTES / 4).fill(9);
  writeTissueWindow(out, null, CAMERA_MM);
  expect(out.every((value) => value === 0)).toBe(true);
});
