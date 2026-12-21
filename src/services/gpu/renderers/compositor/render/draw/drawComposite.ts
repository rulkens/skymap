import type { CompositeBlend } from '../../../../../../@types/rendering/CompositeBlend';
import type { CompositorDef } from '../../../../../../@types/rendering/CompositorDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { ToneMap } from '../../../../../../@types/rendering/ToneMap';
import COMPOSITOR from '../../../../shaders/compositor/fragment.wesl?static';
import { ASINH_SOFTNESS, REINHARD_WHITEPOINT } from '../../../../../../data/toneMapCurve';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { clampExposure } from '../../../../../../utils/tonemap/clampExposure';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { COMPOSITE_BLENDS } from '../../data/compositeBlends';
import { COMPOSITOR_UNIFORM_SCRATCH } from '../../data/compositorUniformScratch';
import { COMPOSITOR_LAYOUT } from '../layouts/compositorLayout';

const NO_TONE = {
  exposure: 1,
  whitepointSq: 0,
  asinhSoftness: 0,
  curve: 0,
  toneEnabled: 0,
  hdrKnee: 0,
  hdrHeadroom: 0,
};

const NO_FILM = {
  contrast: 0,
  lift: 0,
  splitTone: 0,
  grain: 0,
  grainSizePx: 0,
  vignette: 0,
  chromaticPx: 0,
  softnessPx: 0,
  squeeze: 0,
  seed: 0,
};

/**
 * Composite `src` into the open pass. `blend` must be the one `compositor` was created for
 * (it only supplies `preserveAlpha`; the pipeline already baked the blend). With `tone` null
 * the source passes through untouched; a film `tone` needs the film variant's renderer. The
 * caller owns the pass and its timestampWrites. The bind group is rebuilt per draw because
 * `src` is recreated on resize. A renderer draws at most once a frame: it owns one uniform
 * buffer, and a second `writeBuffer` before submit would feed both draws the last write.
 */
export function drawComposite(
  pass: GPURenderPassEncoder,
  compositor: Ready<CompositorDef>,
  src: GPUTextureView,
  blend: CompositeBlend,
  tone: ToneMap | null,
): void {
  const { device, pipelines, resources } = compositor;
  const film = tone?.film ?? null;
  writeUniforms(COMPOSITOR.structs.CompositorUniforms.uniform, COMPOSITOR_UNIFORM_SCRATCH, {
    ...(tone === null
      ? NO_TONE
      : {
          // The store holds raw intent; this pass owns the HDR-buffer and black-frame limits.
          exposure: clampExposure(tone.exposure),
          whitepointSq: REINHARD_WHITEPOINT * REINHARD_WHITEPOINT,
          asinhSoftness: ASINH_SOFTNESS,
          curve: tone.curve,
          toneEnabled: 1,
          // 0 unless the caller opted a swap chain into HDR (`renderFrame` only sets these
          // non-zero when `hdrActiveOf(ctx.renderTargets)` is true).
          hdrKnee: tone.hdrKnee,
          hdrHeadroom: tone.hdrHeadroom,
        }),
    ...(film === null ? NO_FILM : { ...film.grade, seed: film.seed >>> 0 }),
    // From the blend table, NOT the caller: alpha handling is a property of the blend mode.
    preserveAlpha: COMPOSITE_BLENDS[blend].preserveAlpha,
  });
  device.queue.writeBuffer(resources.uniforms, 0, COMPOSITOR_UNIFORM_SCRATCH);
  const bindGroup = device.createBindGroup({
    label: `compositor-bg-${blend}`,
    layout: bindGroupLayout(device, COMPOSITOR_LAYOUT),
    entries: [
      { binding: 0, resource: src },
      { binding: 1, resource: resources.nearest },
      { binding: 2, resource: { buffer: resources.uniforms } },
      { binding: 3, resource: resources.linear },
    ],
  });
  drawFullscreen(pass, pipelines.composite, bindGroup);
}
