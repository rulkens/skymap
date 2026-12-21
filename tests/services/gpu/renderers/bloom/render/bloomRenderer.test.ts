/**
 * bloomRenderer + bloomFilmRenderer on the shared fake GPUDevice. Pinned, because a type-check
 * cannot and a real bug would silently break them:
 *
 *   - the writeBuffer/submit anti-race: every draw writes AND binds its OWN slot of the uniform
 *     buffer, and downsample and upsample use SEPARATE slots even at the same level. A shared
 *     slot would make one draw read another's texel size.
 *   - upsample and fold blend additively, band subtracts; bright, downsample, streak and veil
 *     overwrite. Flipping either side would sum successive frames into garbage or drop the
 *     pyramid's accumulation.
 *   - the film look's pipelines are a renderer of their own: the base pyramid compiles none.
 */
import { describe, it, expect } from 'vitest';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { createBloomFilmRenderer } from '../../../../../../src/services/gpu/renderers/bloom/render/bloomFilmRenderer';
import { createBloomRenderer } from '../../../../../../src/services/gpu/renderers/bloom/render/bloomRenderer';
import { drawBloomBand } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomBand';
import { drawBloomDownsample } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomDownsample';
import { drawBloomFold } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomFold';
import { drawBloomStreak } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomStreak';
import { drawBloomUpsample } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomUpsample';
import { drawBloomVeil } from '../../../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomVeil';
import { ready } from '../../../../../../src/services/gpu/ready';

const FORMAT = { targetFormat: 'rgba16float' } as const;

function renderPass(device: GPUDevice): GPURenderPassEncoder {
  return device
    .createCommandEncoder()
    .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
}

/**
 * Run a draw and return the buffer slot its `nth` bind group wrote and the slot it bound at
 * binding 2. The anti-race property is that these are the same slot for a draw, and different
 * slots across draws that must not share.
 */
function drawAndCapture(
  device: ReturnType<typeof fakeGpuDevice>,
  record: () => void,
  nth = 0,
): { written: string; bound: string } {
  const beforeWrites = device.calls.writeBuffer.length;
  const beforeBinds = device.calls.createBindGroup.length;
  record();
  const write = device.calls.writeBuffer[beforeWrites + nth]!;
  const desc = device.calls.createBindGroup[beforeBinds + nth]!;
  const entries = Array.from(desc.entries) as GPUBindGroupEntry[];
  const bound = entries.find((e) => e.binding === 2)!.resource as GPUBufferBinding;
  const idOf = (buffer: GPUBuffer, offset: number) => `${buffer.label}@${offset}`;
  return {
    written: idOf(write.buffer, write.offset),
    bound: idOf(bound.buffer, bound.offset ?? 0),
  };
}

describe('bloom renderers', () => {
  it('upsample and fold blend additively, band reverse-subtracts; bright, downsample, streak and veil overwrite', async () => {
    const device = fakeGpuDevice();
    const base = createBloomRenderer(device, FORMAT);
    const film = createBloomFilmRenderer(device, FORMAT);
    await compiled(device, ...Object.values(base.pipelines), ...Object.values(film.pipelines));
    const blendOf = (stage: string) =>
      (
        device.calls.createRenderPipelineAsync.find((d) => d.label === `bloom-${stage}-pipeline`)!
          .fragment as GPUFragmentState
      ).targets![0]!.blend;
    for (const stage of ['bright', 'downsample', 'streak', 'veil']) {
      expect(blendOf(stage)).toBeUndefined();
    }
    for (const stage of ['upsample', 'fold']) {
      expect(blendOf(stage)).toEqual({
        color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
        alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      });
    }
    expect(blendOf('band')).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
    });
  });

  it('the base pyramid compiles none of the film look’s pipelines', async () => {
    const device = fakeGpuDevice();
    await compiled(device, ...Object.values(createBloomRenderer(device, FORMAT).pipelines));
    const labels = device.calls.createRenderPipelineAsync.map((d) => d.label);
    expect(labels).not.toContain('bloom-streak-pipeline');
    expect(labels).not.toContain('bloom-veil-pipeline');
    expect(labels).not.toContain('bloom-band-pipeline');
  });

  it('each draw writes and binds its own uniform slot', async () => {
    const device = fakeGpuDevice();
    const baseRenderer = createBloomRenderer(device, FORMAT);
    const filmRenderer = createBloomFilmRenderer(device, FORMAT);
    await compiled(
      device,
      ...Object.values(baseRenderer.pipelines),
      ...Object.values(filmRenderer.pipelines),
    );
    const bloom = ready(device, baseRenderer)!;
    const film = ready(device, filmRenderer)!;
    const pass = renderPass(device);
    // A new view per draw, as a resized target gives: one view and slot would share a cached group.
    const view = () => ({}) as GPUTextureView;

    const d1 = drawAndCapture(device, () =>
      drawBloomDownsample(pass, bloom, view(), 1, [0.5, 0.5], true),
    );
    const d2 = drawAndCapture(device, () =>
      drawBloomDownsample(pass, bloom, view(), 2, [0.25, 0.25], false),
    );
    const u3 = drawAndCapture(device, () => drawBloomUpsample(pass, bloom, view(), 3, [0.1, 0.1]));
    const d3 = drawAndCapture(device, () =>
      drawBloomDownsample(pass, bloom, view(), 3, [0.05, 0.05], false),
    );
    const folds = (['bloom', 'streak', 'veil'] as const).map((kind) =>
      drawAndCapture(device, () => drawBloomFold(pass, bloom, view(), kind, 1)),
    );
    const taps = { texel: 0.01, stride: 1, threshold: 0, falloff: 48, tint: 0.7 };
    const streaks = ([0, 1, 2] as const).map((iteration) =>
      drawAndCapture(device, () => drawBloomStreak(pass, film, view(), iteration, taps)),
    );
    const veils = (['x', 'y'] as const).map((axis) =>
      drawAndCapture(device, () => drawBloomVeil(pass, film, view(), axis, [0.1, 0.1])),
    );
    // band's copy draw runs the fold pipeline, so it must not reuse a fold's slot.
    const bands = [0, 1].map((nth) =>
      drawAndCapture(device, () => drawBloomBand(pass, film, view(), view(), [0.1, 0.1]), nth),
    );
    const all = [d1, d2, u3, d3, ...folds];
    const filmDraws = [...streaks, ...veils, ...bands];

    // Each draw binds exactly the slot it wrote: no read of a sibling's write.
    for (const d of [...all, ...filmDraws]) expect(d.bound).toBe(d.written);
    // No two draws of one frame share a slot, including downsample and upsample at the SAME level.
    expect(new Set(all.map((d) => d.written)).size).toBe(all.length);
    expect(new Set(filmDraws.map((d) => d.written)).size).toBe(filmDraws.length);
  });
});
