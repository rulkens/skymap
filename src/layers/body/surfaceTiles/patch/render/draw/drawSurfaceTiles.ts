import type { SurfaceEffect } from '../../../format/@types/SurfaceEffect';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SurfaceTileDef } from '../../@types/SurfaceTileDef';
import type { SurfaceTileDrawArgs } from '../../@types/SurfaceTileDrawArgs';
import type { BindableResource } from '../../../../../../@types/rendering/resources/BindableResource';
import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import { IDENTITY_MAT3 } from '../../../../../../utils/math/identityMat3';
import { packMeshShadowCasters } from '../../../../../../utils/gpu/packMeshShadowCasters';
import { writeInstances } from '../../../../../../utils/gpu/writeInstances';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { SURFACE_TILE_MESH_RESOLUTION } from '../../../format/data/surfaceTileParams';
import { SURFACE_TILE_PRODUCTS } from '../../../format/data/surfaceTileProducts';
import { surfaceEffectsKey } from '../../../plan/subsystems/surfaceEffectsKey';
import { SURFACE_TILE_LANE_SPECS } from '../../../stream/data/surfaceTileLaneSpecs';
import { PATCH_INSTANCE } from '../../data/patchInstance.constants';
import { SURFACE_TILE_SHARED_LAYOUT_ENTRIES } from '../../data/surfaceTileSharedLayoutEntries.constants';
import { SURFACE_TILE_UNIFORMS } from '../../data/surfaceTileUniforms.constants';
import { SURFACE_TILE_VARIANTS } from '../../data/surfaceTileVariants.constants';
import { fillPatchInstanceColumns } from '../../utils/fillPatchInstanceColumns';
import { patchInstanceScratch } from '../../utils/patchInstanceScratch';
import { surfaceTileMeshShadowBindGroup } from '../../utils/surfaceTileMeshShadowBindGroup';

const SHARED_BINDINGS = SURFACE_TILE_SHARED_LAYOUT_ENTRIES.map((entry) => entry.binding);

/**
 * Rebuild the per-frame `PatchInstance` records from `args.tiles` and issue one instanced indexed
 * draw. No-op if `tiles` is empty. Unasserted caller invariant: `tiles` is non-empty only while
 * the tile subsystem is engaged (altitude-gated, near the body); `vertex.wesl`'s `toCentreLocal`
 * is f32-safe only then, and a far-camera call silently flattens every tile's shading normal.
 */
export const drawSurfaceTiles: DrawFn<SurfaceTileDef, [args: SurfaceTileDrawArgs]> = (
  pass,
  surface,
  args,
) => {
  const { device, pipelines, resources } = surface;
  const { tiles, eyeRelBodyM, radiusM, effects, effectInputs, shading, meshShadows, atlasViews } =
    args;
  if (tiles.length === 0) return;
  const tileCount = tiles.length;

  const key = surfaceEffectsKey(effects);
  const suppliedKey = surfaceEffectsKey(
    (Object.keys(effectInputs) as SurfaceEffect[]).filter(
      (effect) => effectInputs[effect] !== undefined,
    ),
  );
  if (suppliedKey !== key) {
    throw new Error(
      `drawSurfaceTiles: effect inputs '${suppliedKey}' do not match effects '${key}'`,
    );
  }
  const variant = SURFACE_TILE_VARIANTS[key];
  if (variant === undefined) {
    throw new Error(`drawSurfaceTiles: no shader variant for effects '${key}'`);
  }
  const { materialMap, nightLights, cloudShadows } = effectInputs;

  // REAL time, read once per draw: the fade must run while the sim clock is paused or scaled.
  const { columns, bytes } = patchInstanceScratch(tileCount);
  const patches = ensureBufferBytes(device, resources.patches, tileCount * PATCH_INSTANCE.size);
  fillPatchInstanceColumns(
    columns,
    tiles,
    tileCount,
    radiusM,
    eyeRelBodyM,
    performance.now(),
    args.noShadows,
  );
  writeInstances(PATCH_INSTANCE, bytes, columns, tileCount);
  device.queue.writeBuffer(patches, 0, bytes, 0, (tileCount * PATCH_INSTANCE.size) / 4);

  writeUniformBuffer(device, resources.uniforms, SURFACE_TILE_UNIFORMS, {
    vp: args.vp,
    // Identity under the body-slab frame, so rotCol0/1/2 are inert.
    rotCol0: [IDENTITY_MAT3[0], IDENTITY_MAT3[1], IDENTITY_MAT3[2]],
    rotCol1: [IDENTITY_MAT3[3], IDENTITY_MAT3[4], IDENTITY_MAT3[5]],
    rotCol2: [IDENTITY_MAT3[6], IDENTITY_MAT3[7], IDENTITY_MAT3[8]],
    radiusM,
    // The template's `n`: the vertex stage's `(i, j)` divisor, the number the indices were built from.
    meshResolution: SURFACE_TILE_MESH_RESOLUTION,
    camPosRelBodyM: eyeRelBodyM,
    sunDirLocal: args.sunDirLocal,
    roughnessBase: shading.roughnessBase,
    f0: shading.f0,
    sunIrradiance: shading.sunIrradiance,
    ambientLight: args.ambientLight,
    // Unread by variants without the effect; 0 keeps the layout fixed.
    oceanRoughness: materialMap?.oceanRoughness ?? 0,
    cloudShadowStrength: cloudShadows?.strength ?? 0,
    cloudShellRadius: cloudShadows?.shellRadius ?? 0,
    debugLodOverlay: args.debugLodOverlay ? 1 : 0,
    noDisplacement: args.noDisplacement ? 1 : 0,
    noSkirts: args.noSkirts ? 1 : 0,
    sunAngularRadiusRad: args.sunAngularRadiusRad,
  });
  device.queue.writeBuffer(
    resources.meshShadowCasters,
    0,
    meshShadows === null
      ? resources.noMeshCasters
      : packMeshShadowCasters(meshShadows.casters, meshShadows.tuning),
  );

  // Positional, so binding i is entry i; a binding the variant lacks stays null (an extra
  // entry is a WebGPU validation error).
  const bound: (BindableResource | null)[] = Array.from({ length: 10 }, () => null);
  bound[0] = resources.uniforms;
  bound[1] = patches;
  bound[3] = resources.baseSampler;
  bound[4] = resources.atlasSampler;
  bound[6] = materialMap?.view ?? null;
  bound[7] = nightLights?.view ?? null;
  bound[9] = cloudShadows?.view ?? null;
  for (const product of SURFACE_TILE_PRODUCTS) {
    bound[SURFACE_TILE_LANE_SPECS[product].binding] = atlasViews[product];
  }
  const bindGroup = cachedBindGroup(
    device,
    variant.layout,
    // Only the variant's own bindings, in binding order; a missing one throws on the count check.
    ...bound.filter(
      (resource, binding): resource is BindableResource =>
        resource !== null &&
        (SHARED_BINDINGS.includes(binding) || variant.bindings.includes(binding)),
    ),
  );

  pass.setPipeline(pipelines[`${variant.name}${args.mirrored ? 'Front' : 'Back'}`]);
  pass.setBindGroup(0, bindGroup);
  pass.setBindGroup(1, surfaceTileMeshShadowBindGroup(surface, meshShadows?.view ?? null));
  pass.setIndexBuffer(resources.indices.index, resources.indices.indexFormat);
  pass.drawIndexed(resources.indices.indexCount, tileCount);
};
