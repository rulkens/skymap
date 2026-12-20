import vsCode from '../../shaders/bodies/meshBody/vertex.wesl?static';
import fsCode from '../../shaders/bodies/meshBody/fragment.wesl?static';
import contactVsCode from '../../shaders/bodies/contactShadow/vertex.wesl?static';
import contactFsCode from '../../shaders/bodies/contactShadow/fragment.wesl?static';
import shadowVsCode from '../../shaders/bodies/meshShadow/vertex.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { CONTACT_SHADOW_UNIFORM_BYTES } from '../../../../data/mesh/contactShadowUniformLayout';
import { MESH_BODY_UNIFORM_BYTES } from '../../../../data/mesh/meshBodyUniformLayout';
import {
  MESH_SHADOW_DEPTH_BIAS,
  MESH_SHADOW_DEPTH_BIAS_SLOPE,
} from '../../../../data/mesh/meshShadowMap';
import { MESH_TEXTURE_SLOTS } from '../../../../data/mesh/meshTextureSlots';
import { MESH_VERTEX_SLOTS } from '../../../../data/mesh/meshVertexSlots';
import { horizonLookupConstants } from '../../../../utils/gpu/horizonLookupConstants';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';

// The body's reflection probe, after the material maps; the fragment's
// `@group(0) @binding(5)` decoration mirrors this by hand.
export const PROBE_BINDING = 5;

// `MeshShadowDepthUniforms` (shaders/bodies/meshShadow/io.wesl): one mat4.
export const SHADOW_DEPTH_UNIFORM_BYTES = 64;

const VERTEX: ShaderSource = { label: 'meshBody.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'meshBody.fragment', code: fsCode };
const CONTACT_VERTEX: ShaderSource = { label: 'contactShadow.vertex', code: contactVsCode };
const CONTACT_FRAGMENT: ShaderSource = { label: 'contactShadow.fragment', code: contactFsCode };
const SHADOW_VERTEX: ShaderSource = { label: 'meshShadow.vertex', code: shadowVsCode };

// Group 0 holds what a body owns, group 1 what the renderer owns. Binding 1
// of group 0 is vacant: the sampler lives in group 1, and renumbering the
// texture bindings would desync this layout from `MESH_TEXTURE_SLOTS`, which
// the shader's decorations mirror by hand.
export const MESH_BODY_LAYOUT = bindGroupLayoutSpec('meshBody-body-bgl', [
  {
    binding: 0,
    // The vertex stage reads mvp + model; the fragment reads the rest.
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', minBindingSize: MESH_BODY_UNIFORM_BYTES },
  },
  ...MESH_TEXTURE_SLOTS.map((slot) => ({
    binding: slot.binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
  {
    binding: PROBE_BINDING,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
]);

export const MESH_GLOBAL_LAYOUT = bindGroupLayoutSpec('meshBody-global-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

// Group 2: the host's horizon atlas, read with `textureLoad` (`lib/horizonLookup.wesl`),
// and the shadow array with its comparison sampler (`lib/meshShadow.wesl`).
export const MESH_HORIZON_LAYOUT = bindGroupLayoutSpec('meshBody-horizon-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  {
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'depth', viewDimension: '2d-array' },
  },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
]);

export const MESH_CONTACT_LAYOUT = bindGroupLayoutSpec('meshBody-contact-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', minBindingSize: CONTACT_SHADOW_UNIFORM_BYTES },
  },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
]);

export const MESH_SHADOW_LAYOUT = bindGroupLayoutSpec('meshBody-shadow-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX,
    buffer: { type: 'uniform', minBindingSize: SHADOW_DEPTH_UNIFORM_BYTES },
  },
]);

/** `reversedZ` selects this slab's depth convention (single-sourced in `SLAB_REVERSED_Z`). */
export function meshBodyPipeline(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'meshBody-pipeline',
    layout: [MESH_BODY_LAYOUT, MESH_GLOBAL_LAYOUT, MESH_HORIZON_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: MESH_VERTEX_SLOTS.map((slot, location) => ({
        arrayStride: slot.bytes,
        attributes: [{ shaderLocation: location, offset: 0, format: slot.format }],
      })),
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // The sun alone: a mesh body has no sky term to dim.
      constants: horizonLookupConstants(false),
      // No blend descriptor = opaque replace; the foreground composite blends
      // the whole layer.
      targets: [{ format: targetFormat }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw',
      // Both approved sources declare glTF `doubleSided`: a petal or leaf is a
      // single sheet with no interior, so culling its far side deletes half the
      // plant. A closed mesh loses only the cull. `frontFace` still earns its
      // keep — the fragment stage reads `front_facing` to flip the normal.
      cullMode: 'none',
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}

export function meshContactPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'meshBody-contact-pipeline',
    layout: [MESH_CONTACT_LAYOUT],
    vertex: { module: CONTACT_VERTEX, entryPoint: 'vs' },
    fragment: {
      module: CONTACT_FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
          // colour × shade. Alpha is the overlays' transmittance and stays put.
          blend: {
            color: { srcFactor: 'dst', dstFactor: 'zero' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
    // Back faces only, so the box still rasterises with the eye inside it. No
    // depthStencil: this draws in a 'sample' step, which attaches no depth.
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode: 'front' },
  };
}

// Depth only, from the position stream alone. Unculled for the main pipeline's reason
// (single sheets); the bias is the caster's half of the acne guard, the fragment's normal
// offset the receiver's.
export const meshShadowPipeline: RenderPipelineSpec = {
  label: 'meshBody-shadow-pipeline',
  layout: [MESH_SHADOW_LAYOUT],
  vertex: {
    module: SHADOW_VERTEX,
    entryPoint: 'vs',
    buffers: [
      {
        arrayStride: MESH_VERTEX_SLOTS[0].bytes,
        attributes: [{ shaderLocation: 0, offset: 0, format: MESH_VERTEX_SLOTS[0].format }],
      },
    ],
  },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: 'depth16unorm',
    depthWriteEnabled: true,
    depthCompare: 'less',
    depthBias: MESH_SHADOW_DEPTH_BIAS,
    depthBiasSlopeScale: MESH_SHADOW_DEPTH_BIAS_SLOPE,
  },
};
