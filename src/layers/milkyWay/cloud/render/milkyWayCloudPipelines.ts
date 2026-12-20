/**
 * The cloud's two render pipelines as data. Stars and dust compile from two
 * DISJOINT WESL modules: `layout: 'auto'` derives a bind-group layout per
 * module, and a module shared by two pipelines with divergent stage
 * visibility fails the group-equivalent check. Neither declares
 * `depthStencil`: order-independent glow sharing targets with passes that
 * manage their own depth.
 */
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { GEN_RECORD_BYTES } from '../../../../services/engine/galaxyGenerator/v1/genRecordBytes';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';

import starsCode from '../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';
import dustCode from '../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';

const STARS: ShaderSource = { label: 'milkyWayCloud.stars', code: starsCode };
const DUST: ShaderSource = { label: 'milkyWayCloud.dust', code: dustCode };

// Dust's MULTIPLY blend: the fragment's transmittance T composes as `T * dst`,
// exactly how extinction works (no light behind dust => 0). Swapped factors
// give a plausible but physically-wrong image with no error — pinned in tests.
const DUST_BLEND: GPUBlendState = {
  color: { srcFactor: 'dst', dstFactor: 'zero', operation: 'add' },
  alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
};

// Slot-0 corner-quad layout (stride 8, one float32x2 at location 0), shared by
// both pipelines.
const CORNER_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: 8,
  attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
};

// Slot-1 per-instance layouts, one per pass, mirroring generate.wesl's record
// writers exactly. Stars: pos@0, color@12, (size, brightness)@24. Dust:
// pos@0, size@12, color@16, opacity@28. Both read arrayStride from
// GEN_RECORD_BYTES so a stride change is one edit.
const STAR_INSTANCE_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: GEN_RECORD_BYTES,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 1, offset: 0, format: 'float32x3' },
    { shaderLocation: 2, offset: 12, format: 'float32x3' },
    { shaderLocation: 3, offset: 24, format: 'float32x2' },
  ],
};
const DUST_INSTANCE_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: GEN_RECORD_BYTES,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 1, offset: 0, format: 'float32x3' },
    { shaderLocation: 2, offset: 12, format: 'float32' },
    { shaderLocation: 3, offset: 16, format: 'float32x3' },
    { shaderLocation: 4, offset: 28, format: 'float32' },
  ],
};

function cloudPipeline(
  label: string,
  shader: ShaderSource,
  instanceLayout: GPUVertexBufferLayout,
  blend: GPUBlendState,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label,
    layout: 'auto', // pipeline-specific: each owns its bind group and uniform buffer
    vertex: { module: shader, entryPoint: 'vs', buffers: [CORNER_LAYOUT, instanceLayout] },
    fragment: { module: shader, entryPoint: 'fs', targets: [{ format: targetFormat, blend }] },
    primitive: { topology: 'triangle-list' },
  };
}

export const milkyWayCloudStarPipeline = (targetFormat: GPUTextureFormat): RenderPipelineSpec =>
  cloudPipeline(
    'milkyWayCloud-star-pipeline',
    STARS,
    STAR_INSTANCE_LAYOUT,
    ADDITIVE_BLEND,
    targetFormat,
  );

export const milkyWayCloudDustPipeline = (targetFormat: GPUTextureFormat): RenderPipelineSpec =>
  cloudPipeline(
    'milkyWayCloud-dust-pipeline',
    DUST,
    DUST_INSTANCE_LAYOUT,
    DUST_BLEND,
    targetFormat,
  );
