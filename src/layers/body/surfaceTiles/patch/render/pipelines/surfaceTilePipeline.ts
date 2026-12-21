/**
 * surfaceTilePipeline: one fragment variant at one cull mode. The pair differs only in `cullMode`:
 * a capture face mirrors winding (`viewFlipsWinding`). Depth compare is `'nearer-or-equal'`, not
 * `'nearer'`: this pipeline shares the base globe's nominal radius, so ties resolve in ITS favour.
 */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SurfaceTilePipelineOptions } from '../../@types/SurfaceTilePipelineOptions';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../../services/gpu/shaders/bodies/surfaceTile/vertex.wesl?static';
import { SURFACE_TILE_VARIANT_BY_NAME } from '../../data/surfaceTileVariantByName.constants';
import { SURFACE_TILE_MESH_SHADOW_LAYOUT } from '../layouts/surfaceTileMeshShadowLayout';

export function surfaceTilePipeline(opts: SurfaceTilePipelineOptions): RenderPipelineSpec {
  const variant = SURFACE_TILE_VARIANT_BY_NAME[opts.variant];
  return {
    label: `surface-tile-pipeline[${opts.variant}]-cull-${opts.cullMode}`,
    layout: [variant.layout, SURFACE_TILE_MESH_SHADOW_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: variant.fragment,
      entryPoint: 'fs',
      constants: opts.horizonConstants,
      targets: [{ format: opts.targetFormat }], // opaque replace, alpha=1
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches surfacePatchIndices' east x north = outward winding
      cullMode: opts.cullMode,
    },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer-or-equal', opts.reversedZ),
    },
  };
}
