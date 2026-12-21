import type { SurfaceEffect } from '../../../format/@types/SurfaceEffect';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { SurfaceTileDef } from '../../@types/SurfaceTileDef';
import type { SurfaceTileDrawArgs } from '../../@types/SurfaceTileDrawArgs';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { IDENTITY_MAT3 } from '../../../../../../utils/math/identityMat3';
import { packMeshShadowCasters } from '../../../../../../utils/gpu/packMeshShadowCasters';
import { writeInstances } from '../../../../../../utils/gpu/writeInstances';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { MESH_SHADOW_CASTERS_BYTES } from '../../../../../../data/mesh/meshShadowCastersLayout';
import { SURFACE_TILE_MESH_RESOLUTION } from '../../../format/data/surfaceTileParams';
import { SURFACE_TILE_PRODUCTS } from '../../../format/data/surfaceTileProducts';
import { surfaceEffectsKey } from '../../../plan/subsystems/surfaceEffectsKey';
import { SURFACE_TILE_LANE_SPECS } from '../../../stream/data/surfaceTileLaneSpecs';
import { PATCH_INSTANCE } from '../../data/patchInstance';
import { SURFACE_TILE_SHARED_LAYOUT_ENTRIES } from '../../data/surfaceTileSharedLayoutEntries';
import { SURFACE_TILE_UNIFORMS } from '../../data/surfaceTileUniforms';
import { SURFACE_TILE_VARIANTS } from '../../data/surfaceTileVariants';
import { fillPatchInstanceColumns } from '../../utils/fillPatchInstanceColumns';
import { patchInstanceScratch } from '../../utils/patchInstanceScratch';
import { surfaceTileMeshShadowBindGroup } from '../../utils/surfaceTileMeshShadowBindGroup';

const uniformScratch = new Float32Array(SURFACE_TILE_UNIFORMS.size / 4);
const noMeshCasters = new ArrayBuffer(MESH_SHADOW_CASTERS_BYTES);
const atlasBindings = new Set(SURFACE_TILE_PRODUCTS.map((p) => SURFACE_TILE_LANE_SPECS[p].binding));
const sharedBindings = new Set(SURFACE_TILE_SHARED_LAYOUT_ENTRIES.map((entry) => entry.binding));

/**
 * Rebuild the per-frame `PatchInstance` records from `args.tiles` and issue one instanced indexed
 * draw. No-op if `tiles` is empty. Unasserted caller invariant: `tiles` is non-empty only while
 * the tile subsystem is engaged (altitude-gated, near the body); `vertex.wesl`'s `toCentreLocal`
 * is f32-safe only then, and a far-camera call silently flattens every tile's shading normal.
 */
export function drawSurfaceTiles(
  pass: GPURenderPassEncoder,
  surface: Ready<SurfaceTileDef>,
  args: SurfaceTileDrawArgs,
): void {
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

  writeUniforms(SURFACE_TILE_UNIFORMS, uniformScratch, {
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
  device.queue.writeBuffer(resources.uniforms, 0, uniformScratch);
  device.queue.writeBuffer(
    resources.meshShadowCasters,
    0,
    meshShadows === null
      ? noMeshCasters
      : packMeshShadowCasters(meshShadows.casters, meshShadows.tuning),
  );

  // Rebuilt every draw: the views arrive per call.
  const fragmentResources: Readonly<Record<number, GPUBindingResource | undefined>> = {
    3: resources.baseSampler,
    6: materialMap?.view,
    7: nightLights?.view,
    9: cloudShadows?.view,
  };
  // Each product's atlas goes to its lane row's binding, where the pipeline declares one (an
  // extra entry is a WebGPU validation error).
  const atlasEntries = SURFACE_TILE_PRODUCTS.map((product) => ({
    binding: SURFACE_TILE_LANE_SPECS[product].binding,
    resource: atlasViews[product],
  })).filter(({ binding }) => sharedBindings.has(binding) || variant.bindings.includes(binding));
  const bindGroup = device.createBindGroup({
    label: `surface-tile-bg[${key}]`,
    layout: bindGroupLayout(device, variant.layout),
    entries: [
      { binding: 0, resource: { buffer: resources.uniforms } },
      {
        binding: 1,
        resource: { buffer: patches, size: tileCount * PATCH_INSTANCE.size },
      },
      { binding: 4, resource: resources.atlasSampler },
      ...atlasEntries,
      ...variant.bindings
        .filter((binding) => !atlasBindings.has(binding))
        .map((binding) => ({ binding, resource: fragmentResources[binding]! })),
    ],
  });

  pass.setPipeline(pipelines[`${variant.name}${args.mirrored ? 'Front' : 'Back'}`]);
  pass.setBindGroup(0, bindGroup);
  pass.setBindGroup(1, surfaceTileMeshShadowBindGroup(surface, meshShadows?.view ?? null));
  pass.setIndexBuffer(resources.indices.index, resources.indices.indexFormat);
  pass.drawIndexed(resources.indices.indexCount, tileCount);
}
