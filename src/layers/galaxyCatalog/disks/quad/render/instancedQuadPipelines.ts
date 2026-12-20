/**
 * instancedQuadPipelines — the impostor pipeline as data, shared by the textured and procedural
 * disks. Its `@group(0)` layout varies with the atlas shape and uniform visibility, and a layout
 * spec must be a module-level const, so each shape is one const picked by `quadUniformsLayout`.
 */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import type { AtlasConfig } from '../@types/AtlasConfig';
import type { InstancedQuadConfig } from '../@types/InstancedQuadConfig';

/**
 * Per-instance vertex layout shared by all three consumers: four
 * 'float32x4' attributes at locations 0/1/2/3, totalling 64 bytes.
 * Exported so consumers can size their packed 'Float32Array' against
 * the same constant rather than rederiving it.
 *
 * Slot 3 ('vec4<f32>' at offset 48) carries the textured-disk consumer's
 * (hiResLayerIdx, hiResCrossfadeAlpha, _, _) tuple. Quad + procedural
 * consumers zero-fill it. A 'float32x2' attribute would have forced
 * those consumers into an awkward two-float-of-vec4 shape anyway;
 * keeping every consumer on a uniform 'vec4<f32>' stride is cleaner.
 * Slots 14, 15 are a free shelf for the next per-instance attribute.
 */
export const FLOATS_PER_INSTANCE = 16;
export const BYTES_PER_INSTANCE = FLOATS_PER_INSTANCE * 4;

/** The instance buffer layout, byte-for-byte what the vertex shader declares. */
export const QUAD_INSTANCE_BUFFER: GPUVertexBufferLayout = {
  arrayStride: BYTES_PER_INSTANCE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x4' },
    { shaderLocation: 1, offset: 16, format: 'float32x4' },
    { shaderLocation: 2, offset: 32, format: 'float32x4' },
    // Slot 3 carries the textured-disk hi-res LOD tuple
    // (hiResLayerIdx, hiResCrossfadeAlpha, 0, 0). Quad +
    // procedural consumers zero-fill it.
    { shaderLocation: 3, offset: 48, format: 'float32x4' },
  ],
};

const VERTEX = GPUShaderStage.VERTEX;
const VERTEX_FRAGMENT = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;

const ATLAS_ENTRIES: readonly GPUBindGroupLayoutEntry[] = [
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
];
const HI_RES_ENTRIES: readonly GPUBindGroupLayoutEntry[] = [
  {
    binding: 3,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
];

function uniformEntry(visibility: GPUShaderStageFlags): GPUBindGroupLayoutEntry {
  return { binding: 0, visibility, buffer: { type: 'uniform' } };
}

const PLAIN_VERTEX_LAYOUT = bindGroupLayoutSpec('quad-bgl', [uniformEntry(VERTEX)]);
const PLAIN_VERTEX_FRAGMENT_LAYOUT = bindGroupLayoutSpec('quad-bgl-vf', [
  uniformEntry(VERTEX_FRAGMENT),
]);
const ATLAS_VERTEX_LAYOUT = bindGroupLayoutSpec('quad-atlas-bgl', [
  uniformEntry(VERTEX),
  ...ATLAS_ENTRIES,
]);
const ATLAS_VERTEX_FRAGMENT_LAYOUT = bindGroupLayoutSpec('quad-atlas-bgl-vf', [
  uniformEntry(VERTEX_FRAGMENT),
  ...ATLAS_ENTRIES,
]);
const HI_RES_VERTEX_LAYOUT = bindGroupLayoutSpec('quad-hires-bgl', [
  uniformEntry(VERTEX),
  ...ATLAS_ENTRIES,
  ...HI_RES_ENTRIES,
]);
const HI_RES_VERTEX_FRAGMENT_LAYOUT = bindGroupLayoutSpec('quad-hires-bgl-vf', [
  uniformEntry(VERTEX_FRAGMENT),
  ...ATLAS_ENTRIES,
  ...HI_RES_ENTRIES,
]);

/** Bindings must line up with the WGSL `@group(0) @binding` decorations of the consumer's shader. */
export function quadUniformsLayout(
  atlas: AtlasConfig | undefined,
  uniformVisibility: GPUShaderStageFlags,
): BindGroupLayoutSpec {
  const fragmentToo = uniformVisibility === VERTEX_FRAGMENT;
  if (!fragmentToo && uniformVisibility !== VERTEX) {
    throw new Error(`instancedQuad: no layout for uniform visibility ${uniformVisibility}`);
  }
  if (atlas?.hiResArray) return fragmentToo ? HI_RES_VERTEX_FRAGMENT_LAYOUT : HI_RES_VERTEX_LAYOUT;
  if (atlas) return fragmentToo ? ATLAS_VERTEX_FRAGMENT_LAYOUT : ATLAS_VERTEX_LAYOUT;
  return fragmentToo ? PLAIN_VERTEX_FRAGMENT_LAYOUT : PLAIN_VERTEX_LAYOUT;
}

/** Straight-alpha OVER: the 'src-alpha' colour factor (NOT premultiplied 'one') is load-bearing for the forward-compat opaque-material variant. */
const OVER_BLEND: GPUBlendState = {
  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
};

export function instancedQuadPipeline(
  config: Pick<
    InstancedQuadConfig,
    'label' | 'vertexSource' | 'fragmentSource' | 'atlas' | 'blend' | 'targetFormat'
  > & { uniformVisibility: GPUShaderStageFlags },
): RenderPipelineSpec {
  const { label, vertexSource, fragmentSource, atlas, blend, targetFormat, uniformVisibility } =
    config;
  return {
    label: `${label}-pipeline`,
    // @group(0) per-renderer uniforms (+ optional atlas/hi-res bindings);
    // @group(1) the shared focus uniform. Unlike the points
    // pipeline (which carries fade@1 + source@2 and so parks focus at
    // @group(3)), the impostor pipelines have no intervening groups, so
    // focus sits at the first free slot.
    layout: [quadUniformsLayout(atlas, uniformVisibility), FOCUS_UNIFORMS_LAYOUT],
    vertex: {
      module: { label: `${label}.vertex`, code: vertexSource },
      entryPoint: 'vs',
      buffers: [QUAD_INSTANCE_BUFFER],
    },
    fragment: {
      module: { label: `${label}.fragment`, code: fragmentSource },
      entryPoint: 'fs',
      // Additive: emissive pass, overlapping impostors accumulate in the HDR buffer.
      targets: [
        { format: targetFormat, blend: blend === 'additive' ? ADDITIVE_BLEND : OVER_BLEND },
      ],
    },
    primitive: { topology: 'triangle-list' },
  };
}
