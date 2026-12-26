import { fake } from '../../../../../helpers/fake';
/**
 * compositorRenderer + drawComposite on the shared fake GPUDevice (whose passes also check
 * bind-group layout compatibility). Pinned:
 *
 *   - a variant compiles only when its step asks: creating renderers compiles nothing;
 *   - every composite and copy step of the default frame program resolves, through
 *     `compositorFor`, to a variant whose baked blend and target format match the step;
 *   - the blend table (replace = no blend, over = straight-alpha OVER) and the FILM override;
 *   - the written uniform bytes (clamped exposure, whitepoint squared, curve, toneEnabled,
 *     preserveAlpha-from-blend, film lanes);
 *   - the covering-triangle encode, and destroyRenderer releasing the uniform buffer.
 *
 * The JS-mirror curve math itself is exercised in `toneMap.test.ts`.
 */
import { describe, it, expect, vi } from 'vitest';
import { createCompositorRenderer } from '../../../../../../src/services/gpu/renderers/compositor/render/compositorRenderer';
import { drawComposite } from '../../../../../../src/services/gpu/renderers/compositor/render/draw/drawComposite';
import { COMPOSITE_BLENDS } from '../../../../../../src/services/gpu/renderers/compositor/data/compositeBlends.constants';
import { compositorFor } from '../../../../../../src/services/engine/frame/compositorFor';
import { GPU_HANDLE_ROWS } from '../../../../../../src/services/engine/gpuHandles/gpuHandleRegistry';
import { destroyRenderer } from '../../../../../../src/services/gpu/destroyRenderer';
import { ready } from '../../../../../../src/services/gpu/ready';
import { composeRenderTargetRows } from '../../../../../../src/services/engine/layer/composeRenderTargetRows';
import { MAX_PROGRAM } from '../../../../../../src/services/engine/frame/timing/maxProgram';
import { APP_COMPOSITION } from '../../../../../../src/compositions/app';
import { DEFAULT_FILM } from '../../../../../../src/data/film/filmDefaults';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass, commandsNamed } from '../../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import type { CompositeBlend } from '../../../../../../src/@types/rendering/CompositeBlend';
import type { CompositorRenderer } from '../../../../../../src/@types/rendering/CompositorRenderer';
import type { EngineGpuHandles } from '../../../../../../src/@types/engine/handles/EngineGpuHandles';
import type { EngineState } from '../../../../../../src/@types/engine/state/EngineState';
import type { GpuHandleConstructDeps } from '../../../../../../src/@types/engine/handles/GpuHandleConstructDeps';
import type { ToneMap } from '../../../../../../src/@types/rendering/ToneMap';

// A basic tone-map for draws where the exact bytes don't matter.
const TONE: ToneMap = { exposure: 1, curve: 1, hdrKnee: 0, hdrHeadroom: 0, film: null };

// SWAP mirrors the swap chain on macOS; HDR the rgba16float buffer.
const SWAP: GPUTextureFormat = 'bgra8unorm';
const HDR: GPUTextureFormat = 'rgba16float';

const SRC = {} as unknown as GPUTextureView;

/** The renderer for one variant, compiled and ready, as the executor leaves it once its step ran. */
async function make(
  device: ReturnType<typeof fakeGpuDevice>,
  blend: CompositeBlend,
  dstFormat: GPUTextureFormat,
  film = false,
) {
  const renderer = createCompositorRenderer(device, { blend, dstFormat, film });
  await compiled(device, ...Object.values(renderer.pipelines));
  return ready(device, renderer)!;
}

/** The four compositor rows of the registry, built the way the engine builds them. */
async function compositorHandles(device: GPUDevice): Promise<EngineGpuHandles> {
  const gpu: Record<string, unknown> = {};
  const deps = fake<GpuHandleConstructDeps>({ ctx: { device, format: SWAP } });
  for (const row of GPU_HANDLE_ROWS) {
    if (row.key.startsWith('compositor')) {
      gpu[row.key] = await row.construct({} as EngineState, deps);
    }
  }
  return gpu as unknown as EngineGpuHandles;
}

// The scratch is reused across draws, so copy right after each draw.
function written(device: ReturnType<typeof fakeGpuDevice>, i: number) {
  const copy = (device.calls.writeBuffer[i]!.data as Float32Array).slice();
  return { f: copy, u: new Uint32Array(copy.buffer) };
}

function pipelineLabelled(device: ReturnType<typeof fakeGpuDevice>, label: string) {
  const desc = device.calls.createRenderPipelineAsync.find((d) => d.label === label);
  if (!desc) throw new Error(`no pipeline ${label}`);
  return desc;
}

function target0(desc: GPURenderPipelineDescriptor): GPUColorTargetState {
  return [...desc.fragment!.targets][0] as GPUColorTargetState;
}

describe('createCompositorRenderer', () => {
  it('compiles nothing until a row asks', async () => {
    const device = fakeGpuDevice();
    await compositorHandles(device);
    expect(device.calls.createRenderPipelineAsync).toHaveLength(0);
  });

  it('every composite and copy step of the default frame program resolves to a matching variant', async () => {
    const device = fakeGpuDevice();
    const gpu = await compositorHandles(device);
    const layerTargets = APP_COMPOSITION.layers.map((layer) => layer.targets ?? []);
    const rows = composeRenderTargetRows(SWAP, layerTargets);
    const formatOf = (id: string) => rows.find((row) => row.id === id)!.format;
    const film = { grade: DEFAULT_FILM.grade, seed: 1 };
    const checks: [CompositorRenderer | null, CompositeBlend, GPUTextureFormat][] = [];
    for (const step of MAX_PROGRAM) {
      if (step.kind === 'copy') checks.push([gpu.compositorCopy, 'replace', formatOf(step.source)]);
      if (step.kind !== 'composite') continue;
      const { blend, dest, tone } = step.step;
      checks.push([compositorFor(gpu, blend, tone), blend, formatOf(dest)]);
      // Film is a per-frame toggle on the tone-map step, so its variant is reachable too.
      if (tone) checks.push([compositorFor(gpu, blend, { ...tone, film }), blend, formatOf(dest)]);
    }
    expect(checks.length).toBeGreaterThan(0);
    for (const [renderer, blend, format] of checks) {
      const target = target0(
        (await variantDescriptor(device, renderer!)) as GPURenderPipelineDescriptor,
      );
      expect(target.format).toBe(format);
      expect(target.blend).toEqual(COMPOSITE_BLENDS[blend].blend);
    }
  });

  it('replace has no blend state; over is straight-alpha OVER', async () => {
    const device = fakeGpuDevice();
    await make(device, 'replace', SWAP);
    await make(device, 'over', HDR);
    expect(
      target0(pipelineLabelled(device, `compositor-pipeline-replace:${SWAP}:plain`)).blend,
    ).toBeUndefined();
    expect(
      target0(pipelineLabelled(device, `compositor-pipeline-over:${HDR}:plain`)).blend,
    ).toEqual({
      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    });
  });

  it('only the film variant sets the FILM override', async () => {
    const device = fakeGpuDevice();
    await make(device, 'replace', SWAP, true);
    await make(device, 'replace', SWAP, false);
    expect(
      pipelineLabelled(device, `compositor-pipeline-replace:${SWAP}:film`).fragment!.constants,
    ).toEqual({ FILM: 1 });
    expect(
      pipelineLabelled(device, `compositor-pipeline-replace:${SWAP}:plain`).fragment!.constants,
    ).toBeUndefined();
  });
});

describe('drawComposite', () => {
  it('tone set writes clamped exposure, curve, and toneEnabled=1', async () => {
    const device = fakeGpuDevice();
    const c = await make(device, 'replace', SWAP);
    const { pass } = fakeRenderPass(device);

    drawComposite(pass, c, SRC, 'replace', { ...TONE, exposure: 1e9, curve: 2 });
    const first = written(device, 0);
    expect(first.f[0]).toBe(16); // exposure clamped to the upper bound
    expect(first.f[1]).toBe(16); // whitepoint² = 4²
    expect(first.f[2]).toBe(10); // asinh softness default
    expect(first.u[3]).toBe(2); // curve
    expect(first.u[4]).toBe(1); // toneEnabled

    drawComposite(pass, c, SRC, 'replace', { ...TONE, exposure: 1e-9, curve: 2 });
    expect(written(device, 1).f[0]).toBeCloseTo(0.05, 6); // exposure clamped to the lower bound
  });

  it('tone null writes toneEnabled=0', async () => {
    const device = fakeGpuDevice();
    const c = await make(device, 'over', HDR);
    const { pass } = fakeRenderPass(device);
    drawComposite(pass, c, SRC, 'over', null);
    expect(written(device, 0).u[4]).toBe(0);
  });

  it('preserveAlpha comes from the blend, not the caller', async () => {
    const device = fakeGpuDevice();
    const replace = await make(device, 'replace', SWAP);
    const over = await make(device, 'over', HDR);
    const { pass } = fakeRenderPass(device);
    drawComposite(pass, replace, SRC, 'replace', TONE);
    expect(written(device, 0).u[5]).toBe(0);
    drawComposite(pass, over, SRC, 'over', TONE);
    expect(written(device, 1).u[5]).toBe(1);
  });

  it('encodes the covering triangle on the pass it is handed', async () => {
    const device = fakeGpuDevice();
    const c = await make(device, 'replace', SWAP);
    const { pass, commands } = fakeRenderPass(device);
    drawComposite(pass, c, SRC, 'replace', TONE);
    expect(commands.map((cmd) => cmd.method)).toEqual(['setPipeline', 'setBindGroup', 'draw']);
    expect(commandsNamed(commands, 'draw')[0]!.args).toEqual([3]);
  });

  it('film look writes lanes 8..17 beside the HDR knee lanes', async () => {
    const device = fakeGpuDevice();
    const c = await make(device, 'replace', SWAP, true);
    const { pass } = fakeRenderPass(device);
    const { grade } = DEFAULT_FILM;
    drawComposite(pass, c, SRC, 'replace', {
      ...TONE,
      hdrKnee: 4,
      hdrHeadroom: 0.25,
      film: { grade, seed: 7 },
    });

    const { f, u } = written(device, 0);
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
    expect(u[17]).toBe(7);
  });

  it('destroyRenderer releases the variant’s uniform buffer', () => {
    const device = fakeGpuDevice();
    const destroys: ReturnType<typeof vi.fn>[] = [];
    const createBuffer = device.createBuffer.bind(device);
    device.createBuffer = (desc) => {
      const buffer = createBuffer(desc);
      destroys.push(vi.spyOn(buffer, 'destroy'));
      return buffer;
    };
    destroyRenderer(
      createCompositorRenderer(device, { blend: 'over', dstFormat: HDR, film: false }),
    );
    expect(destroys).toHaveLength(1);
    expect(destroys[0]).toHaveBeenCalled();
  });
});

/** The descriptor the fake device saw for `renderer`'s one pipeline, compiling it if needed. */
async function variantDescriptor(
  device: ReturnType<typeof fakeGpuDevice>,
  renderer: CompositorRenderer,
) {
  await compiled(device, renderer.pipelines.composite);
  return pipelineLabelled(device, renderer.pipelines.composite.label!);
}
