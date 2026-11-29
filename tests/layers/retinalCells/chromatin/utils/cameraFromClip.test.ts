/**
 * The chromatin culls and thins from the camera place cameraFromClip reads off the clip matrix
 * alone; a wrong place would thin the wrong items. A shifted lens (the bench's panel offset) must
 * not move it.
 */
import { mat4d } from 'wgpu-matrix';
import { expect, it } from 'vitest';
import { cameraFromClip } from '../../../../../src/layers/retinalCells/chromatin/utils/cameraFromClip';

it('finds the camera of a shifted-lens view in µm', () => {
  const camera = [3.2, -1.7, 12.5];
  const view = mat4d.lookAt(camera, [0.4, 0.2, -0.3], [0, 1, 0]);
  const shift = mat4d.translation([0.2, -0.1, 0]);
  const clip = mat4d.multiply(mat4d.multiply(shift, mat4d.perspective(0.5, 1.7, 0.01, 100)), view);
  cameraFromClip(Float32Array.from(clip)).forEach((v, a) => expect(v).toBeCloseTo(camera[a]!, 4));
});
