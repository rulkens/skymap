import { fake } from '../../helpers/fake';
import { describe, it, expect } from 'vitest';
import { terrain } from '../../../src/layers/body/terrain';
import { IDLE_SURFACE_TILE_PLAN } from '../../../src/layers/body/surfaceTiles/plan/subsystems/idleSurfaceTilePlan';
import type { BodyRuntime } from '../../../src/layers/body/@types/BodyRuntime';
import type { SurfaceTilePlan } from '../../../src/layers/body/surfaceTiles/plan/@types/SurfaceTilePlan';
import type { SurfaceTilePlannerParams } from '../../../src/layers/body/surfaceTiles/plan/@types/SurfaceTilePlannerParams';
import type { TerrainHorizonSample } from '../../../src/@types/camera/terrain/TerrainHorizonSample';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';

describe('terrain', () => {
  it("reads the plan written after it was built, climbing with that plan's params", () => {
    const params = fake<SurfaceTilePlannerParams>({
      tilePx: 512,
      baseLevel: 3,
      bands: [],
      lodBias: 0,
    });
    const tiles = fake<BodyRuntime['surfaceTiles']>({
      stream: { heightAt: (_b, _d, p) => (p === params ? 1234 : -1) },
      plan: IDLE_SURFACE_TILE_PLAN,
    });
    const { heightAt } = terrain(fake<BodyRuntime>({ surfaceTiles: tiles }));

    tiles.plan = fake<SurfaceTilePlan>({ ...IDLE_SURFACE_TILE_PLAN, params });

    expect(heightAt(asSceneBodyId('earth'), [0, 0, 1])).toBe(1234);
  });

  it('reads no horizon while the no-shadows overlay is on, so a rover lights with its ground', () => {
    const sample = fake<TerrainHorizonSample>({ atlas: {}, rect: [0, 0, 1, 1], uv: [0.5, 0.5] });
    let noShadows = true;
    const { horizonAt } = terrain(
      fake<BodyRuntime>({
        surfaceTiles: { stream: { horizonAt: () => sample }, plan: IDLE_SURFACE_TILE_PLAN },
        noTerrainShadows: () => noShadows,
      }),
    );
    const mars = asSceneBodyId('mars');

    expect(horizonAt(mars, [1, 0, 0])).toBeNull();
    noShadows = false;
    expect(horizonAt(mars, [1, 0, 0])).toBe(sample);
  });
});
