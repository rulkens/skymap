/**
 * bloomPyramid — the pipelines, sampler and uniforms behind `BloomPyramid`.
 *
 * Every draw writes and binds its OWN uniform buffer: `queue.writeBuffer` is
 * not ordered against `submit` within a frame, so a buffer shared by two draws
 * feeds both the last write. Hence one buffer per downsample level, a SEPARATE
 * per-level set for upsample (both touch levels 1..3 with different texel
 * sizes), one per fold kind, per streak iteration, per veil axis and per band draw.
 * Upsample and the folds blend additively, band's coarse draw subtracts; every
 * other stage is its target's sole producer and overwrites it.
 */

import { filmStreakOn } from '../../../utils/film/filmStreakOn';
import { filmVeilOn } from '../../../utils/film/filmVeilOn';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { BLOOM_LAYOUT, bloomPipeline } from './bloomPyramidPipelines';
import type { BloomPyramid } from '../../../@types/rendering/BloomPyramid';
import type { BrightParams } from '../../../@types/rendering/BrightParams';
import type { FoldKind } from '../../../@types/rendering/FoldKind';
import type { StreakTaps } from '../../../@types/rendering/StreakTaps';
import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';
import { BLOOM_LEVELS, FOLD_KINDS, VEIL_SIGMA_TEXELS } from '../../../data/bloomConstants';

/** Written to the bright uniform's `u.y`; the shader derives its knee from the threshold and ignores this lane. */
const BRIGHT_KNEE = 0.5;

export function createBloomPyramid(device: GPUDevice, hdrFormat: GPUTextureFormat): BloomPyramid {
  // Linear filtering lands the kernels' sub-texel taps; the default
  // clamp-to-edge is what the tent filter wants at the borders.
  const sampler = device.createSampler({
    label: 'bloomPyramid-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const layout = bindGroupLayout(device, BLOOM_LAYOUT);
  const brightSpec = bloomPipeline('bright', hdrFormat);
  const downsampleSpec = bloomPipeline('downsample', hdrFormat);
  const upsampleSpec = bloomPipeline('upsample', hdrFormat);
  const foldSpec = bloomPipeline('fold', hdrFormat);
  const bandSpec = bloomPipeline('band', hdrFormat);
  const streakSpec = bloomPipeline('streak', hdrFormat);
  const veilSpec = bloomPipeline('veil', hdrFormat);

  const uniformBuffer = (label: string, size: number): GPUBuffer =>
    device.createBuffer({
      label: `bloomPyramid-${label}-uniform`,
      size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  // Indexed by level; the slot each stage never uses (downsample's [0],
  // upsample's [4]) costs one 16-byte buffer.
  const levelBuffers = (stage: string): GPUBuffer[] =>
    Array.from({ length: BLOOM_LEVELS }, (_unused, level) => uniformBuffer(`${stage}${level}`, 16));
  const downTexelBufs = levelBuffers('down');
  const upTexelBufs = levelBuffers('up');
  const brightBuf = uniformBuffer('bright', 16);
  const foldBufs = Object.fromEntries(
    FOLD_KINDS.map((kind) => [kind, uniformBuffer(`fold-${kind}`, 16)]),
  ) as Record<FoldKind, GPUBuffer>;
  const streakBufs = [0, 1, 2].map((iteration) => uniformBuffer(`streak${iteration}`, 32));
  const veilBufs = { x: uniformBuffer('veil-x', 16), y: uniformBuffer('veil-y', 16) };
  const bandBufs = { copy: uniformBuffer('band-copy', 16), texel: uniformBuffer('band-texel', 16) };

  // The bind group is rebuilt per draw: the source view is a `renderTargets`
  // row recreated on resize, so a cached one would bind a destroyed view.
  const draw = (
    pass: GPURenderPassEncoder,
    spec: RenderPipelineSpec,
    srcView: GPUTextureView,
    uniform: GPUBuffer,
    data: number[],
  ): void => {
    device.queue.writeBuffer(uniform, 0, new Float32Array(data));
    pass.setPipeline(pipeline(device, spec));
    pass.setBindGroup(
      0,
      device.createBindGroup({
        label: 'bloomPyramid-bg',
        layout,
        entries: [
          { binding: 0, resource: sampler },
          { binding: 1, resource: srcView },
          { binding: 2, resource: { buffer: uniform } },
        ],
      }),
    );
    pass.draw(3, 1, 0, 0);
  };

  return {
    label: 'bloomPyramid',
    pipelineSpecs: (film) => [
      brightSpec,
      downsampleSpec,
      upsampleSpec,
      foldSpec,
      ...(filmStreakOn(film) ? [bandSpec, streakSpec] : []),
      ...(filmVeilOn(film) ? [veilSpec] : []),
    ],
    bright(pass, srcView, params: BrightParams): void {
      const { threshold, cap, capFloor } = params;
      draw(pass, brightSpec, srcView, brightBuf, [threshold, BRIGHT_KNEE, cap, capFloor]);
    },
    downsample(pass, srcView, level, srcTexelSize, karis): void {
      const data = [srcTexelSize[0], srcTexelSize[1], karis ? 1 : 0, 0];
      draw(pass, downsampleSpec, srcView, downTexelBufs[level]!, data);
    },
    upsample(pass, srcView, level, srcTexelSize): void {
      const data = [srcTexelSize[0], srcTexelSize[1], 0, 0];
      draw(pass, upsampleSpec, srcView, upTexelBufs[level]!, data);
    },
    fold(pass, srcView, kind: FoldKind, strength): void {
      draw(pass, foldSpec, srcView, foldBufs[kind], [strength, 0, 0, 0]);
    },
    band(pass, fineView, coarseView, coarseTexelSize: Vec2): void {
      draw(pass, foldSpec, fineView, bandBufs.copy, [1, 0, 0, 0]);
      const data = [coarseTexelSize[0], coarseTexelSize[1], 0, 0];
      draw(pass, bandSpec, coarseView, bandBufs.texel, data);
    },
    streak(pass, srcView, iteration, taps: StreakTaps): void {
      const { texel, stride, threshold, falloff, tint } = taps;
      const data = [texel, stride, threshold, falloff, tint, 0, 0, 0];
      draw(pass, streakSpec, srcView, streakBufs[iteration]!, data);
    },
    veil(pass, srcView, axis, srcTexelSize: Vec2): void {
      const step = axis === 'x' ? [srcTexelSize[0], 0] : [0, srcTexelSize[1]];
      draw(pass, veilSpec, srcView, veilBufs[axis], [...step, VEIL_SIGMA_TEXELS, 0]);
    },
    destroy(): void {
      // Sampler, layout and pipelines are GC'd; only the buffers need releasing.
      const buffers = [
        ...downTexelBufs,
        ...upTexelBufs,
        brightBuf,
        ...Object.values(foldBufs),
        ...streakBufs,
        veilBufs.x,
        veilBufs.y,
        bandBufs.copy,
        bandBufs.texel,
      ];
      for (const buf of buffers) buf.destroy();
    },
  };
}
