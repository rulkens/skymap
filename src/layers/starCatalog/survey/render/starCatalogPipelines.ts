/**
 * starCatalogPipelines — the survey's draw pipelines and the three bind-group layouts its draw and
 * pick pipelines share (the pick twin is group-equivalent), as data.
 */

import VERTEX from '../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/starCatalog/fragment.wesl?static';
import PICK_FRAGMENT from '../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { OCTREE_CUT_DRAW_LAYOUT } from '../../../../services/gpu/octree/octreeCutGpuPipelines';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

export const STAR_CAMERA_LAYOUT = bindGroupLayoutSpec('star-catalog-camera-bgl', [
  // FRAGMENT for the pick fragment's `pickCode` read (starCatalog/pickFragment.wesl).
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const STAR_RECORDS_LAYOUT = bindGroupLayoutSpec('star-catalog-records-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
]);

// @group(1) is the octree cut's draw bind group.
const STAR_LAYOUTS = [STAR_CAMERA_LAYOUT, OCTREE_CUT_DRAW_LAYOUT, STAR_RECORDS_LAYOUT] as const;

export const starCatalogPipeline = specFamily(function starCatalogPipeline(
  label: string,
  entryPoint: 'fs' | 'fsLinear',
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label,
    layout: STAR_LAYOUTS,
    vertex: { module: VERTEX, entryPoint: 'vs' }, // records vertex-pulled, no vertex buffers
    fragment: {
      module: FRAGMENT,
      entryPoint,
      // One/one additive on premultiplied output — overlapping stars brighten.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    // Three vertices per instanced circumscribing-triangle billboard.
    primitive: { topology: 'triangle-list' },
    // NO depthStencil: neither the hdr nor the star-aggregates target has depth.
  };
});

export const starCatalogPickPipeline = specFamily(function starCatalogPickPipeline(
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'star-catalog-pick-pipeline',
    layout: STAR_LAYOUTS,
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: PICK_FRAGMENT,
      entryPoint: 'fsPick',
      // No blend: the last-written fragment's packed id wins.
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
});
