import { fake } from '../../../helpers/fake';
/**
 * runBloom — the regression guard for the strict-order bloom sub-pipeline.
 *
 * The old ten-`ContentPass` wiring blew the whole screen white: the executor
 * re-fired each reused-target upsample layer at its target's DOWNSAMPLE step,
 * reading a level before this frame's clear, so it pulled in last frame's
 * contents and ramped brightness every frame. These tests pin the fix by
 * asserting the exact pass sequence — every source is a level written EARLIER in
 * the sequence, so nothing reads a stale or uncleared level. A mock pyramid
 * records the ordered method calls (with the source-view id each received) and a
 * mock encoder records each `beginRenderPass` descriptor, so the whole routine
 * runs without a WebGPU device.
 */

import { describe, it, expect, vi } from 'vitest';

import { runBloom } from '../../../../src/services/engine/frame/runBloom';
import type { FrameView } from '../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { GpuTimingService } from '../../../../src/@types/gpu/timing/GpuTimingService';
import type { ReadyBloom } from '../../../../src/@types/rendering/ReadyBloom';
import type { FilmSettings } from '../../../../src/@types/settings/FilmSettings';
import { DEFAULT_FILM } from '../../../../src/data/film/filmDefaults';
import { DEFAULT_BLOOM_CAP } from '../../../../src/data/defaults';

// ── Mock draw functions ──────────────────────────────────────────────────────
//
// Each `drawBloom*` records its call plus the source-view id it received: the id lets a test
// prove downsample(L) read bloom[L-1] and upsample(L) read bloom[L+1], which is exactly what
// the stale-read bug got wrong.

type PyramidCall = {
  method: string;
  level?: number;
  srcId: string;
  karis?: boolean;
  kind?: string;
  iteration?: number;
  axis?: string;
  coarseId?: string;
};

const recorded = vi.hoisted(() => ({ calls: [] as PyramidCall[] }));
const idOf = (view: unknown) => (view as { id: string }).id;
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomBright', () => ({
  drawBloomBright: vi.fn((_pass: unknown, _bloom: unknown, srcView: unknown) => {
    recorded.calls.push({ method: 'bright', srcId: idOf(srcView) });
  }),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomDownsample', () => ({
  drawBloomDownsample: vi.fn(
    (
      _p: unknown,
      _b: unknown,
      srcView: unknown,
      level: number,
      _texel: unknown,
      karis: boolean,
    ) => {
      recorded.calls.push({ method: 'downsample', level, srcId: idOf(srcView), karis });
    },
  ),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomUpsample', () => ({
  drawBloomUpsample: vi.fn((_p: unknown, _b: unknown, srcView: unknown, level: number) => {
    recorded.calls.push({ method: 'upsample', level, srcId: idOf(srcView) });
  }),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomFold', () => ({
  drawBloomFold: vi.fn((_p: unknown, _b: unknown, srcView: unknown, kind: string) => {
    recorded.calls.push({ method: 'fold', srcId: idOf(srcView), kind });
  }),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomBand', () => ({
  drawBloomBand: vi.fn((_p: unknown, _f: unknown, fineView: unknown, coarseView: unknown) => {
    recorded.calls.push({ method: 'band', srcId: idOf(fineView), coarseId: idOf(coarseView) });
  }),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomStreak', () => ({
  drawBloomStreak: vi.fn((_p: unknown, _f: unknown, srcView: unknown, iteration: number) => {
    recorded.calls.push({ method: 'streak', srcId: idOf(srcView), iteration });
  }),
}));
vi.mock('../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomVeil', () => ({
  drawBloomVeil: vi.fn((_p: unknown, _f: unknown, srcView: unknown, axis: string) => {
    recorded.calls.push({ method: 'veil', srcId: idOf(srcView), axis });
  }),
}));
import { drawBloomBand } from '../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomBand';
import { drawBloomBright } from '../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomBright';
import { drawBloomDownsample } from '../../../../src/services/gpu/renderers/bloom/render/draw/drawBloomDownsample';

/** The renderers are opaque to the mocked draw functions; `calls` is what they recorded, in order. */
function makePyramid() {
  recorded.calls.length = 0;
  vi.mocked(drawBloomBand).mockClear();
  vi.mocked(drawBloomBright).mockClear();
  vi.mocked(drawBloomDownsample).mockClear();
  const pyramid = fake<ReadyBloom>({ bloom: {}, film: {} });
  return { pyramid, calls: recorded.calls };
}

// ── Mock encoder ─────────────────────────────────────────────────────────────

function makeEncoder() {
  const passDescs: GPURenderPassDescriptor[] = [];
  const beginRenderPass = vi.fn((desc: GPURenderPassDescriptor) => {
    passDescs.push(desc);
    return { end: vi.fn() } as unknown as GPURenderPassEncoder;
  });
  return {
    encoder: { beginRenderPass } as unknown as GPUCommandEncoder,
    passDescs,
    beginRenderPass,
  };
}

// ── Mock ctx / state / timing ────────────────────────────────────────────────

// hdr clears a=1 (opaque black); every bloom mip clears a=0, matching
// production — the pyramid accumulates additively, so an untouched texel
// must contribute nothing (see `renderTargets.ts`'s `renderTargetRows`).
const BLOOM_SPECS = [
  {
    id: 'hdr',
    format: 'rgba16float' as const,
    depth: null,
    scale: 1,
    clearValue: { r: 0, g: 0, b: 0, a: 1 },
  },
  ...[2, 4, 8, 16, 32].map((scale, n) => ({
    id: `bloom${n}`,
    format: 'rgba16float' as const,
    depth: null,
    scale,
    clearValue: { r: 0, g: 0, b: 0, a: 0 },
  })),
  ...[
    ['streak0', 8],
    ['streak1', 8],
    ['veil0', 32],
    ['veil1', 32],
  ].map(([id, scale]) => ({
    id: id as string,
    format: 'rgba16float' as const,
    depth: null,
    scale: scale as number,
    clearValue: { r: 0, g: 0, b: 0, a: 0 },
  })),
];

function makeCtx(): FrameView {
  // A view whose `id` echoes the target — the pyramid recorder reads it back to
  // prove which level each draw sampled.
  const viewOf = (id: string) => ({ id }) as unknown as GPUTextureView;
  return fake<FrameView>({
    snapshot: {
      renderTargets: {
        viewOf,
        specs: BLOOM_SPECS,
        specOf: (id: string) => {
          const spec = BLOOM_SPECS.find((s) => s.id === id);
          if (!spec) throw new Error(`mock renderTargets: no spec row for '${id}'`);
          return spec;
        },
        // `bloomSrcTexelSize` reads the ALLOCATED size of the source level, so
        // every pass in the sequence throws without this — the fixture mirrors
        // production's `floor(canvas / scale)` over the table declared above.
        sizeOf: (id: string) => {
          const spec = BLOOM_SPECS.find((s) => s.id === id);
          if (!spec) throw new Error(`mock renderTargets: no size for '${id}'`);
          return {
            width: Math.max(1, Math.floor(1920 / spec.scale)),
            height: Math.max(1, Math.floor(1080 / spec.scale)),
          };
        },
      },
    },
    canvasSize: { width: 1920, height: 1080 },
  });
}

const FILM_ON: FilmSettings = {
  ...DEFAULT_FILM,
  enabled: true,
  grade: { ...DEFAULT_FILM.grade, squeeze: 1.5 },
  glow: { ...DEFAULT_FILM.glow, cap: 12, streakStrength: 1, veil: 0.3 },
};

// bloom0 is 1920/2 px wide in the mock ctx: the level-1 downsample's unsqueezed texel x.
const BLOOM0_TEXEL_X = 1 / 960;
// bloom2 is 1920/8 px wide: the band's coarse upsample texel x before the squeeze.
const BLOOM2_TEXEL_X = 1 / 240;

/** What `bright` and the level-1 downsample received: the cap and the squeeze land here. */
function brightAndDownsampleArgs() {
  const params = vi.mocked(drawBloomBright).mock.calls[0]![3];
  const texel = vi.mocked(drawBloomDownsample).mock.calls[0]![4];
  return { params, texel };
}

function makeState(film: FilmSettings = DEFAULT_FILM): EngineState {
  return fake<EngineState>({
    settings: { bloom: { enabled: true, threshold: 0.8, strength: 1.5 }, film },
  });
}

const BLOOM_TIMING = fake<GpuTimingService>({
  enabled: true,
  descriptorFor: vi.fn(() => ({
    querySet: { _stub: 'bloom' } as unknown as GPUQuerySet,
    beginningOfPassWriteIndex: 10,
    endOfPassWriteIndex: 11,
  })),
});

const NO_TIMING = fake<GpuTimingService>({
  enabled: false,
  descriptorFor: () => undefined,
});

/** Read one pass descriptor's single colour attachment. */
function attachmentOf(desc: GPURenderPassDescriptor): {
  view: { id: string };
  loadOp: string;
} {
  return Array.from(desc.colorAttachments as Iterable<unknown>)[0] as {
    view: { id: string };
    loadOp: string;
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('runBloom', () => {
  it('with the look off the pass sequence is exactly bright → down(1..4) → up(3..0) → fold', () => {
    // The single assertion that would have caught the stale-read bug: every
    // downsample(L) reads bloom[L-1] and every upsample(L) reads bloom[L+1] —
    // a level the sequence wrote BEFORE this pass. The old wiring re-fired the
    // upsample at the downsample step, reading last frame's contents.
    const { pyramid, calls } = makePyramid();
    const { encoder } = makeEncoder();
    runBloom(encoder, makeCtx(), makeState(), NO_TIMING, pyramid);

    expect(calls).toEqual([
      { method: 'bright', srcId: 'hdr' },
      { method: 'downsample', level: 1, srcId: 'bloom0', karis: true },
      { method: 'downsample', level: 2, srcId: 'bloom1', karis: false },
      { method: 'downsample', level: 3, srcId: 'bloom2', karis: false },
      { method: 'downsample', level: 4, srcId: 'bloom3', karis: false },
      { method: 'upsample', level: 3, srcId: 'bloom4' },
      { method: 'upsample', level: 2, srcId: 'bloom3' },
      { method: 'upsample', level: 1, srcId: 'bloom2' },
      { method: 'upsample', level: 0, srcId: 'bloom1' },
      { method: 'fold', srcId: 'bloom0', kind: 'bloom' },
    ]);
    // The film glow's cap and squeeze must not leak while the look is off.
    const { params, texel } = brightAndDownsampleArgs();
    expect(params.cap).toBe(DEFAULT_BLOOM_CAP);
    expect(params.capFloor).toBe(DEFAULT_BLOOM_CAP);
    expect(texel[0]).toBeCloseTo(BLOOM0_TEXEL_X);
  });

  it('with the look on, the streak seeds from the bloom1 − bloom2 band after the downsample chain, veil reads bloom4, both folds precede the bloom fold, and the end timestamp rides the last pass', () => {
    const { pyramid, calls } = makePyramid();
    const { encoder, passDescs } = makeEncoder();
    runBloom(encoder, makeCtx(), makeState(FILM_ON), BLOOM_TIMING, pyramid);

    expect(
      calls.map((c) => [
        c.method,
        c.srcId,
        c.kind ?? c.iteration ?? c.axis ?? c.level ?? c.coarseId,
      ]),
    ).toEqual([
      ['bright', 'hdr', undefined],
      ['downsample', 'bloom0', 1],
      ['downsample', 'bloom1', 2],
      ['downsample', 'bloom2', 3],
      ['downsample', 'bloom3', 4],
      ['band', 'bloom1', 'bloom2'],
      ['streak', 'streak0', 0],
      ['streak', 'streak1', 1],
      ['streak', 'streak0', 2],
      ['upsample', 'bloom4', 3],
      ['upsample', 'bloom3', 2],
      ['upsample', 'bloom2', 1],
      ['upsample', 'bloom1', 0],
      ['veil', 'bloom4', 'x'],
      ['veil', 'veil0', 'y'],
      ['fold', 'veil1', 'veil'],
      ['fold', 'streak1', 'streak'],
      ['fold', 'bloom0', 'bloom'],
    ]);
    // Each pass writes the target the next one reads: band → streak0 → streak1 → streak0 → streak1, veil0 → veil1.
    expect(passDescs.slice(5, 9).map((d) => attachmentOf(d).view.id)).toEqual([
      'streak0',
      'streak1',
      'streak0',
      'streak1',
    ]);
    expect(passDescs.slice(13, 15).map((d) => attachmentOf(d).view.id)).toEqual(['veil0', 'veil1']);
    // The band's coarse upsample stretches with the squeeze like the pyramid's own.
    expect(vi.mocked(drawBloomBand).mock.calls[0]![4][0]).toBeCloseTo(BLOOM2_TEXEL_X * 1.5);
    type Tw = { timestampWrites?: GPURenderPassTimestampWrites };
    expect((passDescs.at(-1) as Tw).timestampWrites?.endOfPassWriteIndex).toBe(11);
    for (const desc of passDescs.slice(1, -1)) expect((desc as Tw).timestampWrites).toBeUndefined();
    const { params, texel } = brightAndDownsampleArgs();
    expect(params.cap).toBe(12);
    expect(params.capFloor).toBe(DEFAULT_BLOOM_CAP);
    expect(texel[0]).toBeCloseTo(BLOOM0_TEXEL_X * 1.5);
  });

  it('with the look on and streakStrength 0, no streak pass is encoded', () => {
    // The render-target rows release streak0/1 on the same predicate, so an
    // encoded streak pass here would throw on viewOf in production.
    const { pyramid, calls } = makePyramid();
    const { encoder } = makeEncoder();
    const film = { ...FILM_ON, glow: { ...FILM_ON.glow, streakStrength: 0 } };
    runBloom(encoder, makeCtx(), makeState(film), NO_TIMING, pyramid);

    expect(
      calls.some((c) => c.srcId.startsWith('streak') || ['streak', 'band'].includes(c.method)),
    ).toBe(false);
  });

  it('opens each pass against the level it writes, clearing producers and loading folds', () => {
    // The bright + four downsample passes CLEAR their target (each is its sole
    // producer this sequence); the four additive upsample folds and the fold
    // into hdr LOAD (they accumulate onto a level written earlier this sequence).
    const { pyramid } = makePyramid();
    const { encoder, passDescs } = makeEncoder();
    runBloom(encoder, makeCtx(), makeState(), NO_TIMING, pyramid);

    expect(passDescs.map((d) => attachmentOf(d).view.id)).toEqual([
      'bloom0',
      'bloom1',
      'bloom2',
      'bloom3',
      'bloom4',
      'bloom3',
      'bloom2',
      'bloom1',
      'bloom0',
      'hdr',
    ]);
    expect(passDescs.map((d) => attachmentOf(d).loadOp)).toEqual([
      'clear',
      'clear',
      'clear',
      'clear',
      'clear',
      'load',
      'load',
      'load',
      'load',
      'load',
    ]);
  });

  it('brackets the sequence with one bloom timing span: begin on the first pass, end on the last', () => {
    // The single `'bloom'` slot spans the whole sub-routine — the bright pass
    // carries only the begin index, the fold pass only the end index, both
    // sharing the one query pair. `descriptorFor('bloom')` is consulted once.
    const descriptorFor = vi.fn(() => ({
      querySet: { _stub: 'bloom' } as unknown as GPUQuerySet,
      beginningOfPassWriteIndex: 10,
      endOfPassWriteIndex: 11,
    }));
    const timing = fake<GpuTimingService>({ enabled: true, descriptorFor });
    const { pyramid } = makePyramid();
    const { encoder, passDescs } = makeEncoder();
    runBloom(encoder, makeCtx(), makeState(), timing, pyramid);

    expect(descriptorFor).toHaveBeenCalledTimes(1);
    expect(descriptorFor).toHaveBeenCalledWith('bloom');

    type Tw = { timestampWrites?: GPURenderPassTimestampWrites };
    const firstTw = (passDescs[0] as Tw).timestampWrites;
    const lastTw = (passDescs[passDescs.length - 1] as Tw).timestampWrites;
    expect(firstTw?.beginningOfPassWriteIndex).toBe(10);
    expect(firstTw?.endOfPassWriteIndex).toBeUndefined();
    expect(lastTw?.endOfPassWriteIndex).toBe(11);
    expect(lastTw?.beginningOfPassWriteIndex).toBeUndefined();
    // Same query pair on both ends of the span.
    expect((firstTw?.querySet as unknown as { _stub: string })._stub).toBe('bloom');
    expect((lastTw?.querySet as unknown as { _stub: string })._stub).toBe('bloom');
    // No middle pass carries a timestamp — only the two span ends do.
    for (const desc of passDescs.slice(1, -1)) {
      expect((desc as Tw).timestampWrites).toBeUndefined();
    }
  });
});
