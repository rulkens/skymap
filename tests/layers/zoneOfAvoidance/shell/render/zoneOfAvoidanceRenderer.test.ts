import { describe, it, expect } from 'vitest';
import { createZoneOfAvoidanceRenderer } from '../../../../../src/layers/zoneOfAvoidance/shell/render/zoneOfAvoidanceRenderer';
import { ZONE_OF_AVOIDANCE_SHELL } from '../../../../../src/layers/zoneOfAvoidance/shell/data/zoneOfAvoidanceShell';
import type { OrbitCamera } from '../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { ZoneOfAvoidanceTuning } from '../../../../../src/layers/zoneOfAvoidance/@types/ZoneOfAvoidanceTuning';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { symmetricFrustum } from '../../../../../src/utils/camera/frustum/symmetricFrustum';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

describe('createZoneOfAvoidanceRenderer', () => {
  it('builds a pick pipeline targeting r32uint with no blend and a depth test', async () => {
    // Regression guard: a blend key on an integer target is a validation
    // error, and a missing depthStencil breaks occlusion against other
    // COSMO pick draws.
    const device = fakeGpuDevice();
    const built = await createZoneOfAvoidanceRenderer(device, 'rgba16float', 37);
    await compiled(device, ...built.pipelineSpecs, ...built.pick.pipelineSpecs);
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

describe('zoneOfAvoidanceRenderer window rect', () => {
  const CAM = {
    yaw: 0,
    pitch: 0,
    fovYRad: Math.PI / 3,
    aspect: 2,
    position: [0, 0, 1],
  } as unknown as OrbitCamera;
  const FRUSTUM = symmetricFrustum(Math.PI / 3, 2);
  const TUNING = {
    intensity: 1,
    radialFalloff: 0.5,
    edgeSharpness: 1,
    color: [1, 1, 1],
    labelColor: [1, 1, 1],
  } as ZoneOfAvoidanceTuning;
  // The uniform scratch is reused across calls, so each write is copied.
  async function build() {
    const device = fakeGpuDevice();
    const pass = device
      .createCommandEncoder()
      .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
    const renderer = await createZoneOfAvoidanceRenderer(device, 'rgba16float', 37);
    await compiled(device, ...renderer.pipelineSpecs, ...renderer.pick.pipelineSpecs);
    const windowRect = () =>
      Array.from(
        new Float32Array(device.calls.writeBuffer.at(-1)!.data as ArrayBuffer).subarray(28, 32),
      );
    return { renderer, pass, windowRect };
  }

  it("drawPick writes the window's canvas-NDC rect at bytes 112–127", async () => {
    const { renderer, pass, windowRect } = await build();
    const window = { originPx: [0, 0], sizePx: [1, 1] } as const;
    renderer.drawPick(pass, CAM, FRUSTUM, [100, 50], window, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    const [cx, cy, hx, hy] = windowRect();
    expect(cx).toBeCloseTo(-0.99, 6);
    expect(cy).toBeCloseTo(0.98, 6);
    expect(hx).toBeCloseTo(0.01, 6);
    expect(hy).toBeCloseTo(0.02, 6);
  });

  it('draw writes the whole-canvas NDC rect', async () => {
    const { renderer, pass, windowRect } = await build();
    const window = { originPx: [0, 0], sizePx: [1, 1] } as const;
    renderer.draw(pass, CAM, FRUSTUM, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    expect(windowRect()).toEqual([0, 0, 1, 1]);
    // The buffer is shared, so a pick's rect must not leak.
    renderer.drawPick(pass, CAM, FRUSTUM, [100, 50], window, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    renderer.draw(pass, CAM, FRUSTUM, TUNING, ZONE_OF_AVOIDANCE_SHELL, 1);
    expect(windowRect()).toEqual([0, 0, 1, 1]);
  });
});
