import vsCode from '../../shaders/bodies/orbitTrail/vertex.wesl?static';
import fsCode from '../../shaders/bodies/orbitTrail/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/**
 * Float32 slots per per-instance record: three `Ginv` columns (12) + colour
 * + eccentricity (4) + mean anomaly + fade + viewport (4) + three clip-basis
 * vec4s `Cc`/`Ac`/`Bc` (12, the ribbon impostor's addition —
 * centre/semi-major/semi-minor of the world ellipse, projected), the
 * CPU-clipped visible arc `eStart`/`eSpan` (2), then the eye-relative 3D
 * basis the occlusion test rebuilds orbit points from (12, see
 * `eyeRelativeOrbitBasisKm`) = 46. The caller writes each orbit's record at
 * `i * INSTANCE_FLOATS`.
 */
export const INSTANCE_FLOATS = 46;

/** Per-instance byte stride: 46 × 4 = 184. Must match the pipeline's
 * instance-buffer descriptor AND `orbitTrail/io.wesl`'s `OrbitInstance`. */
export const INSTANCE_STRIDE = INSTANCE_FLOATS * 4; // 184 bytes

/**
 * Per-instance vertex attributes at `@location`s 1..12 — the three `Ginv`
 * columns, colour+eccentricity, mean anomaly+fade, the three clip-basis
 * vec4s, the visible-arc interval, then the three eye-relative basis vec4s.
 * There is no `@location(0)`: `vsRibbon` generates its own geometry from
 * `@builtin(vertex_index)`, so this instance buffer is the pipeline's ONLY
 * vertex buffer. Byte offsets must match `orbitTrail/io.wesl`'s
 * `OrbitInstance` exactly — pinned against that struct by
 * orbitTrailConstants.parity.test.ts.
 */
export const INSTANCE_ATTRIBUTES: readonly GPUVertexAttribute[] = [
  { shaderLocation: 1, offset: 0, format: 'float32x4' }, // Ginv column 0 (.xyz + pad)
  { shaderLocation: 2, offset: 16, format: 'float32x4' }, // Ginv column 1
  { shaderLocation: 3, offset: 32, format: 'float32x4' }, // Ginv column 2
  { shaderLocation: 4, offset: 48, format: 'float32x4' }, // color.rgb + eccentricity
  { shaderLocation: 5, offset: 64, format: 'float32x4' }, // meanAnomalyRad + fadeAlpha + viewportPx
  { shaderLocation: 6, offset: 80, format: 'float32x4' }, // clip basis centre Cc
  { shaderLocation: 7, offset: 96, format: 'float32x4' }, // clip basis semi-major Ac
  { shaderLocation: 8, offset: 112, format: 'float32x4' }, // clip basis semi-minor Bc
  { shaderLocation: 9, offset: 128, format: 'float32x2' }, // visible arc eStart, eSpan
  { shaderLocation: 10, offset: 136, format: 'float32x4' }, // eye-relative ellipse centre (km)
  { shaderLocation: 11, offset: 152, format: 'float32x4' }, // eye-relative semi-major A (km)
  { shaderLocation: 12, offset: 168, format: 'float32x4' }, // eye-relative semi-minor B (km)
];

// ONE vertex module, ONE fragment module — both shared with the debug pipeline.
const VERTEX: ShaderSource = { label: 'orbitTrail.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'orbitTrail.fragment', code: fsCode };

// The frame's occluder spheres: the ONE uniform, per frame not per orbit,
// read by the fragment stage only. Explicit layout, never 'auto'.
export const ORBIT_TRAIL_LAYOUT = bindGroupLayoutSpec('orbit-trail-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
]);

// NO depthStencil: the hdr target has no depth attachment, and declaring a
// depth format for a depthless pass errors. Production and the debug overlay
// share every field but the label and the fragment entry point.
function ribbonPipeline(
  label: string,
  fsEntryPoint: string,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label,
    layout: [ORBIT_TRAIL_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vsRibbon',
      buffers: [
        {
          arrayStride: INSTANCE_STRIDE,
          stepMode: 'instance',
          attributes: [...INSTANCE_ATTRIBUTES],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: fsEntryPoint,
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}

export const orbitTrailPipeline = (targetFormat: GPUTextureFormat): RenderPipelineSpec =>
  ribbonPipeline('orbit-trail-ribbon-pipeline', 'fs', targetFormat);

// The `debug.overlays['orbit-trail-impostor']` overlay: the production vertex stage and profile
// with the constant-colour `fsImpostorRibbon` entry point.
export const orbitTrailDebugPipeline = (targetFormat: GPUTextureFormat): RenderPipelineSpec =>
  ribbonPipeline('orbit-trail-debug-ribbon-pipeline', 'fsImpostorRibbon', targetFormat);
