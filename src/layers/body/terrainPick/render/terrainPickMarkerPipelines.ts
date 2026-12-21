/** terrainPickMarkerPipelines — the marker's bind-group layout and its two draw pipelines. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import vsCode from '../../../../services/gpu/shaders/devTools/terrainPickMarker/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/devTools/terrainPickMarker/fragment.wesl?static';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'terrainPickMarker.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'terrainPickMarker.fragment', code: fsCode };

export const TERRAIN_PICK_MARKER_LAYOUT = bindGroupLayoutSpec('terrain-pick-marker-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

/** The two draws differ only in fragment entry point and depth state. */
function markerPipeline(
  label: string,
  entryPoint: string,
  targetFormat: GPUTextureFormat,
  depthStencil: GPUDepthStencilState,
): RenderPipelineSpec {
  return {
    label,
    layout: [TERRAIN_PICK_MARKER_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint,
      targets: [{ format: targetFormat }], // opaque replace, alpha=1
    },
    // No culling: the quad is built about the camera axes, so its winding
    // depends on which way those axes happen to face.
    primitive: { topology: 'triangle-strip', cullMode: 'none' },
    depthStencil,
  };
}

/** `'always'`: deliberately depth-blind, writes none. Lays the WHOLE silhouette down dim; the pass after it covers the visible part, leaving what the terrain buries. */
export function occludedMarkerPipelineSpec(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return markerPipeline('terrain-pick-marker-occluded-pipeline', 'fsOccluded', targetFormat, {
    format: depthFormat,
    depthWriteEnabled: false,
    depthCompare: 'always',
  });
}

export function markerPipelineSpec(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return markerPipeline('terrain-pick-marker-pipeline', 'fs', targetFormat, {
    format: depthFormat,
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', reversedZ),
  });
}
