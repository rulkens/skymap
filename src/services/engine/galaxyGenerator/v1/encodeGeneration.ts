/**
 * encodeGeneration — records the compute dispatches for one galaxy's star
 * and dust generation passes onto an existing `GPUCommandEncoder`.
 *
 * Both passes bind the same explicit layout; only the output buffer differs.
 *
 * The dust pass is skipped when `dustLayout.capacity === 0` (an
 * elliptical-gated empty layout, see `carveDustLayout`) — nothing to bind or
 * dispatch.
 */
import type { GenerationPipelines } from '../../../../@types/galaxy/GenerationPipelines';
import type { GenerationLayout } from '../../../../@types/galaxy/GenerationLayout';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { GENERATION_LAYOUT } from './generationPipelines';

/** Matches `@workgroup_size(256)` in both `generateStars.wesl` and `generateDust.wesl`. */
const WORKGROUP_SIZE = 256;

function dispatchCount(capacity: number): number {
  return Math.ceil(capacity / WORKGROUP_SIZE); // shader threads past capacity return immediately
}

export function encodeGeneration(args: {
  readonly device: GPUDevice;
  readonly encoder: GPUCommandEncoder;
  readonly pipelines: GenerationPipelines;
  readonly ubo: GPUBuffer;
  readonly starBuf: GPUBuffer;
  readonly starLayout: GenerationLayout;
  readonly dustBuf: GPUBuffer | null;
  readonly dustLayout: GenerationLayout;
}): void {
  const { device, encoder, pipelines, ubo, starBuf, starLayout, dustBuf, dustLayout } = args;

  const starBindGroup = device.createBindGroup({
    label: 'galaxy:genStarsBG',
    layout: bindGroupLayout(device, GENERATION_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: ubo } },
      { binding: 1, resource: { buffer: starBuf } },
    ],
  });
  const starPass = encoder.beginComputePass({ label: 'galaxy:genStarsPass' });
  starPass.setPipeline(pipelines.stars);
  starPass.setBindGroup(0, starBindGroup);
  starPass.dispatchWorkgroups(dispatchCount(starLayout.capacity));
  starPass.end();

  if (dustLayout.capacity === 0 || !dustBuf) return;

  const dustBindGroup = device.createBindGroup({
    label: 'galaxy:genDustBG',
    layout: bindGroupLayout(device, GENERATION_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: ubo } },
      { binding: 1, resource: { buffer: dustBuf } },
    ],
  });
  const dustPass = encoder.beginComputePass({ label: 'galaxy:genDustPass' });
  dustPass.setPipeline(pipelines.dust);
  dustPass.setBindGroup(0, dustBindGroup);
  dustPass.dispatchWorkgroups(dispatchCount(dustLayout.capacity));
  dustPass.end();
}
