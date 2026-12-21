/**
 * letterboxRenderer — the bar geometry against a recording pass encoder, plus the
 * real `?static` imports so weslStaticPlugin links `letterbox/*.wesl` under Vitest.
 */

import { beforeAll, describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { createLetterboxRenderer } from '../../../../../../src/services/gpu/renderers/letterbox/render/letterboxRenderer';
import { drawLetterbox } from '../../../../../../src/services/gpu/renderers/letterbox/render/draw/drawLetterbox';
import { ready } from '../../../../../../src/services/gpu/ready';
import type { Ready } from '../../../../../../src/@types/rendering/Ready';
import type { LetterboxDef } from '../../../../../../src/@types/rendering/LetterboxDef';

function recordingPass() {
  const calls: string[] = [];
  const pass = {
    setPipeline: vi.fn(() => void calls.push('pipeline')),
    setScissorRect: vi.fn((...rect: number[]) => void calls.push(`scissor ${rect.join(' ')}`)),
    draw: vi.fn((count: number) => void calls.push(`draw ${count}`)),
  };
  return { pass: pass as unknown as GPURenderPassEncoder, calls };
}

describe('createLetterboxRenderer', () => {
  let letterbox: Ready<LetterboxDef>;
  beforeAll(async () => {
    const device = fakeGpuDevice();
    const renderer = createLetterboxRenderer(device, { targetFormat: 'bgra8unorm' });
    await compiled(device, ...Object.values(renderer.pipelines));
    letterbox = ready(device, renderer)!;
  });

  it('draws a top and a bottom bar under scissor rects, then resets the scissor', () => {
    // floor((900 − 1600 / 2.39) / 2) = 115
    const { pass, calls } = recordingPass();
    drawLetterbox(pass, letterbox, { width: 1600, height: 900 }, 2.39);
    expect(calls).toEqual([
      'pipeline',
      'scissor 0 0 1600 115',
      'draw 3',
      'scissor 0 785 1600 115',
      'draw 3',
      'scissor 0 0 1600 900',
    ]);
  });

  it('draws a left and a right bar on a frame wider than 2.39:1', () => {
    // floor((2400 − 900 × 2.39) / 2) = 124
    const { pass, calls } = recordingPass();
    drawLetterbox(pass, letterbox, { width: 2400, height: 900 }, 2.39);
    expect(calls).toEqual([
      'pipeline',
      'scissor 0 0 124 900',
      'draw 3',
      'scissor 2276 0 124 900',
      'draw 3',
      'scissor 0 0 2400 900',
    ]);
  });

  it('draws left and right bars on a landscape frame at a portrait ratio', () => {
    // floor((1600 − 900 × 9 / 16) / 2) = 546
    const { pass, calls } = recordingPass();
    drawLetterbox(pass, letterbox, { width: 1600, height: 900 }, 9 / 16);
    expect(calls).toEqual([
      'pipeline',
      'scissor 0 0 546 900',
      'draw 3',
      'scissor 1054 0 546 900',
      'draw 3',
      'scissor 0 0 1600 900',
    ]);
  });

  it('draws nothing on a frame that is 2.39:1 already', () => {
    const { pass, calls } = recordingPass();
    drawLetterbox(pass, letterbox, { width: 2390, height: 1000 }, 2.39);
    expect(calls).toEqual([]);
  });
});
