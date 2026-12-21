import { describe, expect, it, vi } from 'vitest';
import { drawOrbitConics } from '../../../../src/services/engine/frame/drawOrbitConics';
import type { OrbitTrail } from '../../../../src/@types/rendering/orbitTrailRenderer/OrbitTrail';
import type { OrbitTrailView } from '../../../../src/@types/rendering/orbitTrailRenderer/OrbitTrailView';
import type { Ready } from '../../../../src/@types/rendering/Ready';
import type { OrbitTrailDef } from '../../../../src/services/gpu/renderers/bodies/@types/OrbitTrailDef';
import { MAX_ORBIT_TRAILS } from '../../../../src/services/gpu/renderers/bodies/data/maxOrbitTrails.constants';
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

const column = (lanes: number) => new Float32Array(MAX_ORBIT_TRAILS * lanes);
const renderer = {
  resources: {
    ginv0: column(4),
    ginv1: column(4),
    ginv2: column(4),
    params: column(4),
    phase: column(4),
    cc: column(4),
    ac: column(4),
    bc: column(4),
    arc: column(2),
    occCentre: column(4),
    occMajor: column(4),
    occMinor: column(4),
  },
} as unknown as Ready<OrbitTrailDef>;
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
});
