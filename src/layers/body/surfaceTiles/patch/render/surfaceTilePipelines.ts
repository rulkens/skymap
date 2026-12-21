/**
 * surfaceTilePipelines — one fragment variant per `surfaceEffectsKey`, with the
 * fragment-only bindings it declares, the bind-group layout built from them, and
 * the pipelines. Bindings 0/1/2/4 are shared with the vertex stage and every variant;
 * 8 stays a hole (the base globe's normal map). Atlas bindings (5, 10, 11) are the
 * lane rows' `binding`s, listed here so the layout declares them. A registry row
 * whose key is missing here fails a test.
 */

import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { SurfaceTileVariant } from '../@types/SurfaceTileVariant';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { MESH_SHADOW_CASTERS_BYTES } from '../../../../../data/mesh/meshShadowCastersLayout';
import vsCode from '../../../../../services/gpu/shaders/bodies/surfaceTile/vertex.wesl?static';
import fragmentBare from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentBare.wesl?static';
import fragmentEarth from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentEarth.wesl?static';
import { PATCH_INSTANCE_BYTES } from './surfaceTileLayout';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'surfaceTile.vertex', code: vsCode };

/** Group 1: the site bodies' sun shadows on this ground (`lib/meshShadow.wesl`). */
export const MESH_SHADOW_LAYOUT = bindGroupLayoutSpec('surface-tile-mesh-shadow-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', minBindingSize: MESH_SHADOW_CASTERS_BYTES },
  },
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'depth', viewDimension: '2d-array' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
]);

/** Bindings 0/1/2/4: the vertex stage's, present in every variant. */
export const SHARED_LAYOUT_ENTRIES: readonly GPUBindGroupLayoutEntry[] = [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.VERTEX,
    buffer: { type: 'read-only-storage', minBindingSize: PATCH_INSTANCE_BYTES },
  },
  // Terrain-RGB codes are `textureLoad`ed by the vertex stage, never sampled: unfilterable.
  {
    binding: 2,
    visibility: GPUShaderStage.VERTEX,
    texture: { sampleType: 'unfilterable-float' },
  },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
];

// No binding 8 (whole-globe normal map): patches take their normal from the
// height field, and compositing both would shade the same relief twice.
const FRAGMENT_LAYOUT_ENTRIES: Readonly<Record<number, GPUBindGroupLayoutEntry>> = {
  3: { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  5: { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  6: { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  7: { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  9: { binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  10: { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  // Horizon angle bytes, `textureLoad`ed and decoded per post (`lib/horizonLookup.wesl`).
  11: {
    binding: 11,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float' },
  },
};

function layoutEntries(bindings: readonly number[]): GPUBindGroupLayoutEntry[] {
  return [
    ...SHARED_LAYOUT_ENTRIES,
    ...bindings.map((binding) => FRAGMENT_LAYOUT_ENTRIES[binding]!),
  ];
}

const BARE_BINDINGS = [5, 11];
const BARE_LAYOUT = bindGroupLayoutSpec('surface-tile-bgl[]', layoutEntries(BARE_BINDINGS));

const EARTH_BINDINGS = [3, 5, 6, 7, 9, 10, 11];
const EARTH_LAYOUT = bindGroupLayoutSpec(
  'surface-tile-bgl[cloudShadows+materialMap+nightLights]',
  layoutEntries(EARTH_BINDINGS),
);

export const SURFACE_TILE_SHADER_VARIANTS: Readonly<Record<string, SurfaceTileVariant>> = {
  '': {
    fragment: { label: 'surfaceTile.fragment[]', code: fragmentBare },
    bindings: BARE_BINDINGS,
    layout: BARE_LAYOUT,
  },
  'cloudShadows+materialMap+nightLights': {
    fragment: {
      label: 'surfaceTile.fragment[cloudShadows+materialMap+nightLights]',
      code: fragmentEarth,
    },
    bindings: EARTH_BINDINGS,
    layout: EARTH_LAYOUT,
  },
};

/** `cullMode` is the one difference between the pair: a capture face mirrors winding (`viewFlipsWinding`). */
export function surfaceTilePipelineSpec(
  key: string,
  cullMode: GPUCullMode,
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
  horizonConstants: Record<string, GPUPipelineConstantValue>,
): RenderPipelineSpec {
  const variant = SURFACE_TILE_SHADER_VARIANTS[key]!;
  return {
    label: `surface-tile-pipeline[${key}]-cull-${cullMode}`,
    layout: [variant.layout, MESH_SHADOW_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: variant.fragment,
      entryPoint: 'fs',
      constants: horizonConstants,
      targets: [{ format: targetFormat }], // opaque replace, alpha=1
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches surfacePatchIndices' east x north = outward winding
      cullMode,
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer-or-equal', reversedZ),
    },
  };
}
