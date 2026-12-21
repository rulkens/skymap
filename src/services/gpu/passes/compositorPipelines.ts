/**
 * compositorPipelines — the compositor's pipelines as data. One pipeline per
 * (blend, dst format, film): blend, target format and the FILM override are
 * baked in, so each key compiles once, on the first frame a step needs it.
 */

// Vertex and fragment are split so each stage compiles a strictly-smaller
// module; both import their shared structs from `shaders/compositor/io.wesl`
// so the vertex-to-fragment interface stays byte-identical.
import { specFamily } from '../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../shaders/compositor/vertex.wesl?static';
import FRAGMENT from '../shaders/compositor/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import type { CompositeBlend } from '../../../@types/rendering/CompositeBlend';

export const COMPOSITOR_LAYOUT = bindGroupLayoutSpec('compositor-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
]);

// Blend semantics are DATA, not branches: alpha handling is a column here,
// never a draw argument, because coverage is a property of the blend mode.

export const COMPOSITE_BLENDS: Record<
  CompositeBlend,
  { readonly blend: GPUBlendState | undefined; readonly preserveAlpha: 0 | 1 }
> = {
  // Overwrite the destination — no blending. The fragment forces alpha
  // 1.0 (preserveAlpha 0): the swap chain is premultiplied-alphaMode and
  // the tone-map consumer relies on an opaque result.
  replace: { blend: undefined, preserveAlpha: 0 },
  // Straight-alpha Porter-Duff OVER. The fragment emits un-premultiplied
  // colour and the blend hardware applies the src-alpha coverage multiply
  // — premultiplying in the shader too would double-multiply and darken
  // edges. Alpha composites so stacked translucent layers accumulate
  // coverage correctly (preserveAlpha 1).
  over: {
    blend: {
      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    },
    preserveAlpha: 1,
  },
};

export function compositorKey(
  blend: CompositeBlend,
  dstFormat: GPUTextureFormat,
  film: boolean,
): string {
  return `${blend}:${dstFormat}:${film ? 'film' : 'plain'}`;
}

export const compositorPipeline = specFamily(function compositorPipeline(
  blend: CompositeBlend,
  dstFormat: GPUTextureFormat,
  film: boolean,
): RenderPipelineSpec {
  return {
    label: `compositor-pipeline-${compositorKey(blend, dstFormat, film)}`,
    layout: [COMPOSITOR_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: film ? { FILM: 1 } : undefined,
      targets: [{ format: dstFormat, blend: COMPOSITE_BLENDS[blend].blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
});
