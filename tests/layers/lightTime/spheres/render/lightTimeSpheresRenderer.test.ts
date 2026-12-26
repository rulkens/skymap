import { describe, it, expect } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createLightTimeSpheresRenderer } from '../../../../../src/layers/lightTime/spheres/render/lightTimeSpheresRenderer';
import { drawLightTimeSpheres } from '../../../../../src/layers/lightTime/spheres/render/draw/drawLightTimeSpheres';
import { LIGHT_TIME_SPHERES } from '../../../../../src/layers/lightTime/spheres/data/lightTimeSpheres';
import { ready } from '../../../../../src/services/gpu/ready';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import type { OrbitCamera } from '../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ViewFrustum } from '../../../../../src/@types/camera/projection/ViewFrustum';

// Float indices of the uniform block (lightTime/io.wesl): a renderer-side shift fails here, not on screen.
const COUNT = 11;
const RECT = 12;
const SLOT_0 = 16;
const SLOT_FLOATS = 8;

const CENTRE: Vec3 = [5e-6, -2e-6, 1e-6];
// yaw = pitch = 0 looks along -Z, so an eye at centre + (0, 0, d) faces the centre.
const CAM = { yaw: 0, pitch: 0, fovYRad: Math.PI / 3, aspect: 1 } as OrbitCamera;

/** Draws once and returns the uniform floats the renderer uploaded. */
async function drawUniforms(
  camPos: Vec3,
  opacities: readonly number[],
  frustum: ViewFrustum = symmetricFrustum(CAM.fovYRad, 1),
): Promise<Float32Array> {
  const device = fakeGpuDevice();
  const renderer = createLightTimeSpheresRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  const { pass } = fakeRenderPass(device);
  drawLightTimeSpheres(pass, ready(device, renderer)!, CAM, camPos, frustum, {
    centre: CENTRE,
    opacities,
  });
  // The scratch is reused across draws, so copy it out.
  return (device.calls.writeBuffer[0]!.data as Float32Array).slice();
}

const opacitiesWith = (entries: Record<number, number>) =>
  LIGHT_TIME_SPHERES.map((_, i) => entries[i] ?? 0);

describe('drawLightTimeSpheres', () => {
  it('packs an off-axis frustum: ray axis tilted to the window centre, x and y half-extents apart', async () => {
    const hour = LIGHT_TIME_SPHERES[2]!.radiusMpc;
    const u = await drawUniforms(
      [CENTRE[0], CENTRE[1], CENTRE[2] + 5 * hour],
      opacitiesWith({ 2: 1 }),
      { tanLeft: -0.5, tanRight: 1.5, tanDown: -1, tanUp: 0.6 },
    );
    expect([u[0], u[1], u[2]].map((v) => v!.toFixed(6))).toEqual([
      '0.500000',
      '-0.200000',
      '-1.000000',
    ]);
    expect(u[3]).toBeCloseTo(0.8, 6); // tanHalfY
    expect(u[7]).toBeCloseTo(1, 6); // tanHalfX
    expect((u[RECT]! + u[RECT + 2]!) / 2).toBeCloseTo(-0.5, 3);
    expect((u[RECT + 1]! + u[RECT + 3]!) / 2).toBeCloseTo(0.25, 3);
  });

  it('packs only visible spheres, in table order, with c = |ro|^2 - 1 and the count', async () => {
    const second = LIGHT_TIME_SPHERES[0]!.radiusMpc;
    const hour = LIGHT_TIME_SPHERES[2]!.radiusMpc;
    const eyeDist = 5 * hour;
    const u = await drawUniforms(
      [CENTRE[0], CENTRE[1], CENTRE[2] + eyeDist],
      opacitiesWith({ 0: 0.25, 2: 0.5 }),
    );
    expect(u[COUNT]).toBe(2);
    const roSecond = eyeDist / second;
    expect(u[SLOT_0 + 2]! / roSecond).toBeCloseTo(1, 5);
    expect(u[SLOT_0 + 3]).toBe(0.25);
    expect(u[SLOT_0 + 4]! / (roSecond * roSecond - 1)).toBeCloseTo(1, 5);
    expect(u[SLOT_0 + SLOT_FLOATS + 2]).toBeCloseTo(5, 4);
    expect(u[SLOT_0 + SLOT_FLOATS + 3]).toBe(0.5);
    expect(u[SLOT_0 + SLOT_FLOATS + 4]).toBeCloseTo(24, 3);
  });

  it('bounds the rect below full screen when the camera is outside the largest visible sphere', async () => {
    const hour = LIGHT_TIME_SPHERES[2]!.radiusMpc;
    const outside = await drawUniforms(
      [CENTRE[0], CENTRE[1], CENTRE[2] + 5 * hour],
      opacitiesWith({ 2: 1 }),
    );
    expect(outside[RECT + 2]).toBeLessThan(1);
  });
});
