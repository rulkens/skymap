/**
 * structureMarkerPipelines — the marker halo, ring and ring-pick pipelines as data.
 * All three share one explicit layout, so one bind group is valid against each.
 * Each stage keeps its own ShaderSource (one module per pipeline), though the
 * halo and ring stages compile from the same file.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import haloVsCode from '../../../../services/gpu/shaders/structureMarker/halo.wesl?static';
import haloFsCode from '../../../../services/gpu/shaders/structureMarker/halo.wesl?static';
import ringVsCode from '../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import ringFsCode from '../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import ringPickVsCode from '../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import ringPickFsCode from '../../../../services/gpu/shaders/structureMarker/ringPick.wesl?static';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { ADDITIVE_BLEND, PREMULTIPLIED_OVER_BLEND } from '../../../../services/gpu/lib/blendStates';
import { COSMO, NEAR0, SLAB_REVERSED_Z } from '../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../services/engine/frame/pickProgram';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const HALO_VS: ShaderSource = { label: 'structureMarker.halo.vs', code: haloVsCode };
const HALO_FS: ShaderSource = { label: 'structureMarker.halo.fs', code: haloFsCode };
const RING_VS: ShaderSource = { label: 'structureMarker.ring.vs', code: ringVsCode };
const RING_FS: ShaderSource = { label: 'structureMarker.ring.fs', code: ringFsCode };
const RING_PICK_VS: ShaderSource = { label: 'structureMarker.pick.vs', code: ringPickVsCode };
const RING_PICK_FS: ShaderSource = { label: 'structureMarker.pick.fs', code: ringPickFsCode };

export const MARKER_CAMERA_LAYOUT = bindGroupLayoutSpec('structure-marker-camera-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const MARKER_SOURCE_LAYOUT = bindGroupLayoutSpec('structure-marker-source-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

/**
 * The @group(1) fade slot is unused by these shaders but must be the canonical
 * fade layout: draw-time validation compares it with whatever fade group the
 * previous HDR pass left bound there.
 */
const MARKER_LAYOUT = [MARKER_CAMERA_LAYOUT, FADE_UNIFORMS_LAYOUT, MARKER_SOURCE_LAYOUT];

/**
 * Instance layout (VsIn in structureMarker/io.wesl): position.xyz + radius, halo rgba,
 * ring rgba, pickable.
 */
export const MARKER_INSTANCE_FLOATS = 13;
export const MARKER_PICKABLE_FLOAT = 12;
export const MARKER_INSTANCE_BYTES = MARKER_INSTANCE_FLOATS * 4;
const MARKER_HALO_BYTE_OFFSET = 4 * 4;
const MARKER_RING_BYTE_OFFSET = 8 * 4;
const MARKER_PICKABLE_BYTE_OFFSET = MARKER_PICKABLE_FLOAT * 4;

const VERTEX_BUFFERS: GPUVertexBufferLayout[] = [
  {
    arrayStride: MARKER_INSTANCE_BYTES,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x4' }, // positionAndRadius
      { shaderLocation: 1, offset: MARKER_HALO_BYTE_OFFSET, format: 'float32x4' }, // haloColorAndAlpha
      { shaderLocation: 2, offset: MARKER_RING_BYTE_OFFSET, format: 'float32x4' }, // ringColorAndAlpha
      { shaderLocation: 3, offset: MARKER_PICKABLE_BYTE_OFFSET, format: 'float32' }, // pickable
    ],
  },
];

export function markerHaloPipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'structure-marker-halo-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: HALO_VS, entryPoint: 'vs', buffers: VERTEX_BUFFERS },
    fragment: {
      module: HALO_FS,
      entryPoint: 'fs',
      // Additive: the halo is emissive glow, not an occluding overlay.
      targets: [{ format, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // No depthStencil: markers are a UI overlay.
  };
}

export function markerRingPipeline(format: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'structure-marker-ring-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: RING_VS, entryPoint: 'vs', buffers: VERTEX_BUFFERS },
    fragment: {
      module: RING_FS,
      entryPoint: 'fs',
      // Premultiplied OVER: the ring is an opaque indicator edge, so it occludes.
      targets: [{ format, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}

/**
 * A second batch inside the galaxy pick pass: the pick depth attachment is shared,
 * so a closer galaxy fragment wins the pixel over an occluded ring. Integer target,
 * hence no blend.
 */
export function markerRingPickPipeline(slab: typeof NEAR0 | typeof COSMO): RenderPipelineSpec {
  return {
    label: 'structure-marker-ring-pick-pipeline',
    layout: MARKER_LAYOUT,
    vertex: { module: RING_PICK_VS, entryPoint: 'vs', buffers: VERTEX_BUFFERS },
    fragment: {
      module: RING_PICK_FS,
      entryPoint: slab === NEAR0 ? 'fsRingPickBanded' : 'fsRingPick',
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: pickDepthFormat(slab),
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[slab]!),
    },
  };
}
