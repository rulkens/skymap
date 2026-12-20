import vsCode from '../../shaders/labels/vertex.wesl?static';
import vsOccludeCode from '../../shaders/labels/vertexOcclude.wesl?static';
import fsCode from '../../shaders/labels/fragment.wesl?static';
import fsOccludeCode from '../../shaders/labels/fragmentOcclude.wesl?static';
import vsOccludeMaskCode from '../../shaders/labels/vertexOccludeMask.wesl?static';
import fsOccludeMaskCode from '../../shaders/labels/fragmentOccludeMask.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { GLYPH_INSTANCE_BYTES } from '../../../../data/labels/glyphInstanceBytes';
import { PREMULTIPLIED_OVER_BLEND } from '../../lib/blendStates';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../lib/unitQuad';
import { OCCLUSION_COVERAGE_LAYOUT } from './occlusionCoverageGroup';

export type LabelVariant = 'plain' | 'occlude' | 'mask';
export type LabelEntry = 'glyphs' | 'leaders';

// Group 0: uniforms and records for the vertex stage, the atlas (2, 3, read by
// lib/msdf.wesl), and the style table at 4. The mask fragment reads the uniforms too:
// the output size maps its px onto a mask of another size.
export const LABEL_LAYOUT = bindGroupLayoutSpec('label-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  },
  { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 4, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
]);

// The mask variant's whole group(1) (`lib/occlusionMask.wesl`) is one 32-bit float texture read by
// `textureLoad`, in the vertex stage for the verdict and the fragment for coverage.
export const LABEL_OCCLUSION_MASK_LAYOUT = bindGroupLayoutSpec('label-occlusion-mask-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
    texture: { sampleType: 'unfilterable-float' },
  },
]);

const VERTEX = { label: 'labels.vertex', code: vsCode } satisfies ShaderSource;
const FRAGMENT = { label: 'labels.fragment', code: fsCode } satisfies ShaderSource;
const VERTEX_OCCLUDE = {
  label: 'labels.vertexOcclude',
  code: vsOccludeCode,
} satisfies ShaderSource;
const FRAGMENT_OCCLUDE = {
  label: 'labels.fragmentOcclude',
  code: fsOccludeCode,
} satisfies ShaderSource;
const VERTEX_OCCLUDE_MASK = {
  label: 'labels.vertexOccludeMask',
  code: vsOccludeMaskCode,
} satisfies ShaderSource;
const FRAGMENT_OCCLUDE_MASK = {
  label: 'labels.fragmentOccludeMask',
  code: fsOccludeMaskCode,
} satisfies ShaderSource;

const VARIANTS = {
  plain: {
    label: 'label-pipeline',
    layout: [LABEL_LAYOUT],
    vertex: { module: VERTEX, glyphs: 'vs', leaders: 'vsLeader' },
    fragment: { module: FRAGMENT, glyphs: 'fs', leaders: 'fsLeader' },
  },
  occlude: {
    label: 'label-pipeline-occlude',
    layout: [LABEL_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
    vertex: { module: VERTEX_OCCLUDE, glyphs: 'vsOcclude', leaders: 'vsLeaderOcclude' },
    fragment: { module: FRAGMENT_OCCLUDE, glyphs: 'fs', leaders: 'fsLeaderOcclude' },
  },
  mask: {
    label: 'label-pipeline-occlude-mask',
    layout: [LABEL_LAYOUT, LABEL_OCCLUSION_MASK_LAYOUT],
    vertex: {
      module: VERTEX_OCCLUDE_MASK,
      glyphs: 'vsOccludeMask',
      leaders: 'vsLeaderOccludeMask',
    },
    fragment: {
      module: FRAGMENT_OCCLUDE_MASK,
      glyphs: 'fs',
      leaders: 'fsLeaderOccludeMask',
    },
  },
} as const;

const GLYPH_BUFFERS: readonly GPUVertexBufferLayout[] = [
  UNIT_QUAD_VERTEX_LAYOUT,
  {
    arrayStride: GLYPH_INSTANCE_BYTES,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 1, offset: 0, format: 'float32x2' }, // localOffset
      { shaderLocation: 2, offset: 8, format: 'float32x2' }, // localSize
      { shaderLocation: 3, offset: 16, format: 'float32x4' }, // uvRect
      { shaderLocation: 4, offset: 32, format: 'uint32' }, // labelIndex
      { shaderLocation: 5, offset: 36, format: 'uint32' }, // fontIndex
    ],
  },
];

// One variant is the glyphs plus the leaders: the same modules and layout, one leader instance
// per record instead of one per glyph. No depthStencil: labels are a pure UI overlay.
export function labelPipeline(
  variant: LabelVariant,
  entry: LabelEntry,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  const v = VARIANTS[variant];
  return {
    label: `${v.label}-${entry}`,
    layout: v.layout,
    vertex: {
      module: v.vertex.module,
      entryPoint: v.vertex[entry],
      buffers: entry === 'glyphs' ? GLYPH_BUFFERS : [UNIT_QUAD_VERTEX_LAYOUT],
    },
    fragment: {
      module: v.fragment.module,
      entryPoint: v.fragment[entry],
      targets: [{ format: targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
