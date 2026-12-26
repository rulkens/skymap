import { fake } from '../../../../helpers/fake';
import { describe, it, expect } from 'vitest';
import { createZoneOfAvoidanceRenderer } from '../../../../../src/layers/zoneOfAvoidance/shell/render/zoneOfAvoidanceRenderer';
import { drawZoneOfAvoidance } from '../../../../../src/layers/zoneOfAvoidance/shell/render/draw/drawZoneOfAvoidance';
import { drawZoneOfAvoidancePick } from '../../../../../src/layers/zoneOfAvoidance/shell/render/draw/drawZoneOfAvoidancePick';
import { ZONE_OF_AVOIDANCE_SHELL } from '../../../../../src/layers/zoneOfAvoidance/shell/data/zoneOfAvoidanceShell';
import type { OrbitCamera } from '../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { ZoneOfAvoidanceTuning } from '../../../../../src/layers/zoneOfAvoidance/@types/ZoneOfAvoidanceTuning';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';

async function build() {
  const device = fakeGpuDevice();
  const renderer = createZoneOfAvoidanceRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, renderer, band: ready(device, renderer)! };
}

describe('createZoneOfAvoidanceRenderer', () => {
  it('builds a pick pipeline targeting r32uint with no blend and a depth test', async () => {
    // Regression guard: a blend key on an integer target is a validation
    // error, and a missing depthStencil breaks occlusion against other
    // COSMO pick draws.
    const { device } = await build();
    const pick = device.calls.createRenderPipelineAsync.find(
      (p) => p.label === 'zoneOfAvoidance-pick-pipeline',
    );
    expect(pick).toBeDefined();
    const target = Array.from(pick!.fragment!.targets!)[0]!;
    expect(target!.format).toBe('r32uint');
    expect(target!.blend).toBeUndefined();
    expect(pick!.depthStencil).toBeDefined();
  });
});

describe('zoneOfAvoidance draws', () => {
  const CAM = fake<OrbitCamera>({
    yaw: 0,
    pitch: 0,
    fovYRad: Math.PI / 3,
    aspect: 2,
    position: [0, 0, 1],
  });
  const FRUSTUM = symmetricFrustum(Math.PI / 3, 2);
  const TUNING = {
    intensity: 1,
    radialFalloff: 0.5,
    edgeSharpness: 1,
    color: [1, 1, 1],
    labelColor: [1, 1, 1],
  } as ZoneOfAvoidanceTuning;
  const WINDOW = { originPx: [0, 0], sizePx: [1, 1] } as const;
  // The uniform scratch is reused across calls, so read each write at once.
  const lastWords = (device: ReturnType<typeof fakeGpuDevice>) =>
    new Float32Array((device.calls.writeBuffer.at(-1)!.data as Float32Array).slice());

  it("drawPick writes the window's canvas-NDC rect at bytes 112-127 and the pick word", async () => {
    const { device, band } = await build();
    const { pass } = fakeRenderPass(device);
    drawZoneOfAvoidancePick(
      pass,
      band,
      CAM,
      FRUSTUM,
      [100, 50],
      WINDOW,
      TUNING,
      ZONE_OF_AVOIDANCE_SHELL,
      1,
      37,
    );
    const words = lastWords(device);
    const [cx, cy, hx, hy] = words.subarray(28, 32);
    expect(cx).toBeCloseTo(-0.99, 6);
    expect(cy).toBeCloseTo(0.98, 6);
    expect(hx).toBeCloseTo(0.01, 6);
    expect(hy).toBeCloseTo(0.02, 6);
    expect(new Uint32Array(words.buffer)[25]).not.toBe(0);
  });

  it('draw writes the whole-canvas NDC rect, even after a pick', async () => {
    const { device, band } = await build();
    const { pass } = fakeRenderPass(device);
    drawZoneOfAvoidance(pass, band, CAM, FRUSTUM, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    expect([...lastWords(device).subarray(28, 32)]).toEqual([0, 0, 1, 1]);
    drawZoneOfAvoidancePick(
      pass,
      band,
      CAM,
      FRUSTUM,
      [100, 50],
      WINDOW,
      TUNING,
      ZONE_OF_AVOIDANCE_SHELL,
      1,
      37,
    );
    drawZoneOfAvoidance(pass, band, CAM, FRUSTUM, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    expect([...lastWords(device).subarray(28, 32)]).toEqual([0, 0, 1, 1]);
  });
});
