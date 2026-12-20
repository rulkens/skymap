/**
 * starCatalogPipelines — the survey's draw pipelines and the three bind-group layouts its draw and
 * pick pipelines share (the pick twin is group-equivalent), as data.
 */

import vsCode from '../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/starCatalog/fragment.wesl?static';
import pickFsCode from '../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';

const VERTEX: ShaderSource = { label: 'starCatalog.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'starCatalog.fragment', code: fsCode };
const PICK_VERTEX: ShaderSource = { label: 'starCatalogPick.vertex', code: vsCode };
const PICK_FRAGMENT: ShaderSource = { label: 'starCatalogPick.pickFragment', code: pickFsCode };

export const STAR_CAMERA_LAYOUT = bindGroupLayoutSpec('star-catalog-camera-bgl', [
  // FRAGMENT for the pick fragment's `pickCode` read (starCatalog/pickFragment.wesl).
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  },
]);

/** Entries equal `octreeCutGpu`'s `drawBgl`, whose bind groups fill `@group(1)`. */
export const STAR_CUT_DRAW_LAYOUT = bindGroupLayoutSpec('star-cut-draw-bgl', [
  { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
  { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
  { binding: 2, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
  { binding: 3, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
  { binding: 4, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
]);

export const STAR_RECORDS_LAYOUT = bindGroupLayoutSpec('star-catalog-records-bgl', [
  { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
]);

const STAR_LAYOUTS = [STAR_CAMERA_LAYOUT, STAR_CUT_DRAW_LAYOUT, STAR_RECORDS_LAYOUT] as const;

export function starCatalogPipeline(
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
}

export function starCatalogPickPipeline(reversedZ: boolean): RenderPipelineSpec {
  return {
    label: 'star-catalog-pick-pipeline',
    layout: STAR_LAYOUTS,
    vertex: { module: PICK_VERTEX, entryPoint: 'vs' },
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
}
