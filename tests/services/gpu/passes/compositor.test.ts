/**
 * Tests for the unified `createCompositor` primitive, on the shared fake GPUDevice
 * (whose passes also check bind-group layout compatibility). Coverage:
 *
 *   - every (blend, film, format) pipeline compiles at creation; `draw` only looks
 *     keys up and throws on a miss, naming the key;
 *   - every composite and copy step of the default frame program finds its key;
 *   - the blend-state table (replace = no blend, over = straight-alpha
 *     OVER, additive = one/one) and the per-key dst format;
 *   - the packed uniform bytes (clamped exposure, whitepoint², curve,
 *     toneEnabled, preserveAlpha-from-blend, film lanes);
 *   - the covering-triangle encode (draw(3,1,0,0), no beginRenderPass);
 *   - destroy releasing every uniform buffer.
 *
 * The JS-mirror curve math itself is exercised in `toneMap.test.ts`.
 */
import { describe, it, expect, vi } from 'vitest';
import { createCompositor } from '../../../../src/services/gpu/passes/compositor';
import { compositorKey } from '../../../../src/services/gpu/passes/compositorPipelines';
import { compositorFormats } from '../../../../src/services/gpu/passes/compositorFormats';
import { composeRenderTargetRows } from '../../../../src/services/engine/layer/composeRenderTargetRows';
import { MAX_PROGRAM } from '../../../../src/services/engine/frame/timing/maxProgram';
import { APP_COMPOSITION } from '../../../../src/compositions/app';
import { DEFAULT_FILM } from '../../../../src/data/film/filmDefaults';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass, commandsNamed } from '../../../helpers/gpu/fakePass';
import type { ToneMap } from '../../../../src/@types/rendering/ToneMap';

// A basic tone-map for draws where the exact bytes don't matter.
const TONE: ToneMap = { exposure: 1, curve: 1, hdrKnee: 0, hdrHeadroom: 0, film: null };

// SWAP mirrors the swap chain on macOS; HDR the rgba16float buffer.
const SWAP: GPUTextureFormat = 'bgra8unorm';
const HDR: GPUTextureFormat = 'rgba16float';
const FORMATS = [SWAP, HDR];

const SRC = {} as unknown as GPUTextureView;

function make(device: GPUDevice, formats: readonly GPUTextureFormat[] = FORMATS) {
  return createCompositor({ device, formats });
}

// The compositor reuses one scratch ArrayBuffer across draws, so copy right after each draw.
function packedBytes(device: ReturnType<typeof fakeGpuDevice>, i: number): ArrayBuffer {
  return (device.calls.writeBuffer[i]!.data as ArrayBuffer).slice(0);
}

function pipelineFor(device: ReturnType<typeof fakeGpuDevice>, key: string) {
  const desc = device.calls.createRenderPipelineAsync.find(
    (d) => d.label === `compositor-pipeline-${key}`,
  );
  if (!desc) throw new Error(`no pipeline ${key}`);
  return desc;
}

function target0(desc: GPURenderPipelineDescriptor): GPUColorTargetState {
  return [...desc.fragment!.targets][0] as GPUColorTargetState;
}

describe('createCompositor', () => {
  it('compiles every blend × {film, plain} × format up front, and draw compiles nothing', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    expect(device.calls.createRenderPipelineAsync).toHaveLength(3 * 2 * FORMATS.length);
    const { pass } = fakeRenderPass(device);
    c.draw(pass, SRC, 'replace', TONE, SWAP);
    c.draw(pass, SRC, 'replace', TONE, SWAP);
    expect(device.calls.createRenderPipelineAsync).toHaveLength(3 * 2 * FORMATS.length);
  });

  it('draw throws, naming the key, for a format that was not prewarmed', async () => {
    const device = fakeGpuDevice();
    const c = await make(device, [SWAP]);
    const { pass } = fakeRenderPass(device);
    expect(() => c.draw(pass, SRC, 'over', TONE, HDR)).toThrow(compositorKey('over', HDR, false));
  });

  it('every composite step of the default frame program has a prewarmed pipeline', async () => {
    const device = fakeGpuDevice();
    const layerTargets = APP_COMPOSITION.layers.map((layer) => layer.targets ?? []);
    const rows = composeRenderTargetRows(SWAP, layerTargets);
    const c = await make(device, compositorFormats(SWAP, layerTargets));
    const formatOf = (id: string) => rows.find((row) => row.id === id)!.format;
    const { pass } = fakeRenderPass(device);
    let draws = 0;
    for (const step of MAX_PROGRAM) {
      // A copy draws plain `replace` into its source row's format (see executeFrame).
      if (step.kind === 'copy') {
        c.draw(pass, SRC, 'replace', null, formatOf(step.source));
        draws++;
      }
      if (step.kind !== 'composite') continue;
      const { source: _source, dest, blend, tone } = step.step;
      c.draw(pass, SRC, blend, tone, formatOf(dest));
      // Film is a per-frame toggle on the tone-map step, so its variant must exist too.
      if (tone)
        c.draw(
          pass,
          SRC,
          blend,
          { ...tone, film: { grade: DEFAULT_FILM.grade, seed: 1 } },
          formatOf(dest),
        );
      draws++;
    }
    expect(draws).toBeGreaterThan(0);
  });

  it('replace has no blend state; over is straight-alpha OVER; additive is one/one', async () => {
    const device = fakeGpuDevice();
    await make(device);
    expect(
      target0(pipelineFor(device, compositorKey('replace', SWAP, false))).blend,
    ).toBeUndefined();
    expect(target0(pipelineFor(device, compositorKey('over', SWAP, false))).blend).toEqual({
      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    });
    expect(target0(pipelineFor(device, compositorKey('additive', HDR, false))).blend).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
  });

  it('bakes each key’s dst format into its pipeline target', async () => {
    const device = fakeGpuDevice();
    await make(device);
    expect(target0(pipelineFor(device, compositorKey('over', SWAP, false))).format).toBe(SWAP);
    expect(target0(pipelineFor(device, compositorKey('over', HDR, false))).format).toBe(HDR);
  });

  it('tone set packs clamped exposure, curve, and toneEnabled=1', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    const { pass } = fakeRenderPass(device);

    c.draw(
      pass,
      SRC,
      'replace',
      { exposure: 1e9, curve: 2, hdrKnee: 0, hdrHeadroom: 0, film: null },
      SWAP,
    );
    const b1 = packedBytes(device, 0);
    const f1 = new Float32Array(b1);
    const u1 = new Uint32Array(b1);
    expect(f1[0]).toBe(16); // exposure clamped to the upper bound
    expect(f1[1]).toBe(16); // whitepoint² = 4²
    expect(f1[2]).toBe(10); // asinh softness default
    expect(u1[3]).toBe(2); // curve
    expect(u1[4]).toBe(1); // toneEnabled

    c.draw(
      pass,
      SRC,
      'replace',
      { exposure: 1e-9, curve: 2, hdrKnee: 0, hdrHeadroom: 0, film: null },
      SWAP,
    );
    const f2 = new Float32Array(packedBytes(device, 1));
    expect(f2[0]).toBeCloseTo(0.05, 6); // exposure clamped to the lower bound
  });

  it('tone null packs toneEnabled=0', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    const { pass } = fakeRenderPass(device);
    c.draw(pass, SRC, 'over', null, SWAP);
    expect(new Uint32Array(packedBytes(device, 0))[4]).toBe(0);
  });

  it('preserveAlpha packs from the blend, not the caller', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    const { pass } = fakeRenderPass(device);
    c.draw(pass, SRC, 'replace', TONE, SWAP);
    expect(new Uint32Array(packedBytes(device, 0))[5]).toBe(0);
    c.draw(pass, SRC, 'over', TONE, SWAP);
    expect(new Uint32Array(packedBytes(device, 1))[5]).toBe(1);
  });

  it('draw encodes the covering triangle on the pass it is handed', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    const { pass, commands } = fakeRenderPass(device);
    c.draw(pass, SRC, 'replace', TONE, SWAP);
    expect(commands.map((cmd) => cmd.method)).toEqual(['setPipeline', 'setBindGroup', 'draw']);
    expect(commandsNamed(commands, 'draw')[0]!.args).toEqual([3, 1, 0, 0]);
  });

  it('film look packs lanes 8..17 and compiles the FILM variant', async () => {
    const device = fakeGpuDevice();
    const c = await make(device);
    const { pass } = fakeRenderPass(device);
    const grade = DEFAULT_FILM.grade;
    // HDR on too, so lanes 6-7 and the film lanes are packed into one buffer.
    const filmTone: ToneMap = { ...TONE, hdrKnee: 4, hdrHeadroom: 0.25, film: { grade, seed: 7 } };
    c.draw(pass, SRC, 'replace', filmTone, SWAP);
    const bytes = packedBytes(device, 0);
    c.draw(pass, SRC, 'replace', TONE, SWAP);

    const f = new Float32Array(bytes);
    expect([f[6], f[7]]).toEqual([4, 0.25]);
    const lanes = [
      grade.contrast,
      grade.lift,
      grade.splitTone,
      grade.grain,
      grade.grainSizePx,
      grade.vignette,
      grade.chromaticPx,
      grade.softnessPx,
      grade.squeeze,
    ].map(Math.fround);
    expect([...f.slice(8, 17)]).toEqual(lanes);
    expect(new Uint32Array(bytes)[17]).toBe(7);

    expect(pipelineFor(device, compositorKey('replace', SWAP, true)).fragment!.constants).toEqual({
      FILM: 1,
    });
    expect(
      pipelineFor(device, compositorKey('replace', SWAP, false)).fragment!.constants,
    ).toBeUndefined();
  });

  it('destroy releases every uniform buffer', async () => {
    const device = fakeGpuDevice();
    const destroys: ReturnType<typeof vi.fn>[] = [];
    const createBuffer = device.createBuffer.bind(device);
    device.createBuffer = (desc) => {
      const buffer = createBuffer(desc);
      destroys.push(vi.spyOn(buffer, 'destroy'));
      return buffer;
    };
    const c = await make(device);
    expect(destroys).toHaveLength(3 * 2 * FORMATS.length);
    c.destroy();
    for (const destroy of destroys) expect(destroy).toHaveBeenCalled();
  });
});
