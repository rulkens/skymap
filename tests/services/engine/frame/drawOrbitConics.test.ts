import { fake } from '../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { drawOrbitConics } from '../../../../src/services/engine/frame/drawOrbitConics';
import type { OrbitTrail } from '../../../../src/@types/rendering/orbitTrailRenderer/OrbitTrail';
import type { OrbitTrailView } from '../../../../src/@types/rendering/orbitTrailRenderer/OrbitTrailView';
import type { Ready } from '../../../../src/@types/rendering/Ready';
import type { OrbitTrailDef } from '../../../../src/services/gpu/renderers/bodies/@types/OrbitTrailDef';
import { ORBIT_TRAIL_INITIAL_TRAILS } from '../../../../src/services/gpu/renderers/bodies/data/orbitTrailInitialTrails.constants';
import { createOrbitTrailRenderer } from '../../../../src/services/gpu/renderers/bodies/render/orbitTrailRenderer';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { drawOrbitTrails } from '../../../../src/services/gpu/renderers/bodies/render/draw/drawOrbitTrails';

vi.mock('../../../../src/services/gpu/renderers/bodies/render/draw/drawOrbitTrails', () => ({
  drawOrbitTrails: vi.fn(),
}));

// Eye at the origin looking down -z under a plain perspective; column-major f64.
const vp = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, -0.02, 0]);
const at: OrbitTrailView = {
  slabVp: vp,
  viewportPx: [1000, 1000],
  eyeMpc: [0, 0, 0],
  pxPerRad: 1000,
  occluders: {
    count: 0,
    spheresKm: new Float32Array(4),
    slotsKm: Array.from({ length: 16 }, () => new Float32Array(4)),
  },
  depth: { frame: null, view: {} as GPUTextureView },
};
const trail = (radiusMpc: number): OrbitTrail => ({
  centerMpc: [0, 0, -1],
  semiMajorMpc: [radiusMpc, 0, 0],
  semiMinorMpc: [0, radiusMpc, 0],
  eccentricity: 0,
  meanAnomalyRad: 0,
  color: [1, 1, 1],
  fade: 1,
});

const device = fakeGpuDevice();
const renderer = fake<Ready<OrbitTrailDef>>({
  device,
  resources: createOrbitTrailRenderer(device, 'rgba16float').resources,
});
const draw = vi.mocked(drawOrbitTrails);

describe('drawOrbitConics', () => {
  it('draws only the trails writeOrbitTrailRecord accepts', () => {
    draw.mockClear();
    drawOrbitConics({} as GPURenderPassEncoder, renderer, [trail(1e-12), trail(0.3)], at);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0]![2].count).toBe(1);
  });

  it('does not call draw when every trail is culled', () => {
    draw.mockClear();
    drawOrbitConics({} as GPURenderPassEncoder, renderer, [trail(1e-12)], at);
    expect(draw).not.toHaveBeenCalled();
  });

  it('hands every trail to the draw past the initial capacity, with columns that back them', () => {
    draw.mockClear();
    const n = ORBIT_TRAIL_INITIAL_TRAILS + 5;
    drawOrbitConics(
      {} as GPURenderPassEncoder,
      renderer,
      Array.from({ length: n }, () => trail(0.3)),
      at,
    );
    const args = draw.mock.calls[0]![2];
    expect(args.count).toBe(n);
    expect(args.columns.arc.length / 2).toBeGreaterThanOrEqual(n);
  });
});
