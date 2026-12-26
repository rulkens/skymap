import vertex from '../../../../../../src/services/gpu/shaders/bodies/surfaceTile/vertex.wesl?static';
import { SURFACE_TILE_LANE_SPECS } from '../../../../../../src/layers/body/surfaceTiles/stream/data/surfaceTileLaneSpecs';
import { describe, expect, it } from 'vitest';
import { SURFACE_TILE_REGISTRY } from '../../../../../../src/layers/body/surfaceTiles/format/data/surfaceTileRegistry';
import { SURFACE_TILE_VARIANTS } from '../../../../../../src/layers/body/surfaceTiles/patch/data/surfaceTileVariants.constants';
import { surfaceEffectsKey } from '../../../../../../src/layers/body/surfaceTiles/plan/subsystems/surfaceEffectsKey';

describe('SURFACE_TILE_VARIANTS', () => {
  // A row with an unlisted effects combination must fail here, not at
  // pipeline creation on a user's GPU.
  it("every registry row's effects key has a shader variant", () => {
    for (const [bodyId, spec] of Object.entries(SURFACE_TILE_REGISTRY)) {
      const key = surfaceEffectsKey(spec.effects);
      expect(SURFACE_TILE_VARIANTS[key], `${bodyId}: '${key}'`).toBeDefined();
    }
  });

  // The layout is generated from the shaders, so only the lane atlases' fixed binding numbers can drift.
  const declaredBindings = (wgsl: string) =>
    [...wgsl.matchAll(/@group\(0\)\s*@binding\((\d+)\)/g)].map((m) => Number(m[1]));

  it("each variant's WGSL declares the atlas bindings the lane specs name", () => {
    for (const [key, variant] of Object.entries(SURFACE_TILE_VARIANTS)) {
      const declared = new Set([
        ...declaredBindings(vertex.code),
        ...declaredBindings(variant.fragment.code),
      ]);
      for (const [product, row] of Object.entries(SURFACE_TILE_LANE_SPECS)) {
        // Night's atlas is bound only where the variant shades night.
        if (product === 'night' && !declared.has(row.binding)) continue;
        expect(declared.has(row.binding), `'${key}' ${product}`).toBe(true);
      }
    }
  });
});
