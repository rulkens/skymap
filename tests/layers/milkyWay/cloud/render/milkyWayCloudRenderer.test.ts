import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import type { FakeGpuCalls } from '../../../../helpers/gpu/fakeGpuDevice';
import { createMilkyWayCloudRenderer } from '../../../../../src/layers/milkyWay/cloud/render/milkyWayCloudRenderer';
import { GEN_RECORD_BYTES } from '../../../../../src/services/engine/galaxyGenerator/v1/genRecordBytes';
import { MILKY_WAY_MODEL_SCALE } from '../../../../../src/data/milkyWay/milkyWayModelScale';
import type { MilkyWayCloudRenderer } from '../../../../../src/layers/milkyWay/cloud/@types/MilkyWayCloudRenderer';
import type { MilkyWayCloudBuffers } from '../../../../../src/layers/milkyWay/cloud/@types/MilkyWayCloudBuffers';
import type { MilkyWayCloudDrawArgs } from '../../../../../src/layers/milkyWay/cloud/@types/MilkyWayCloudDrawArgs';

/** What `drawStars`/`drawDust` recorded on the one pass, as pipeline-label / draw events. */
type Recorded = { kind: 'pipeline'; label: string } | { kind: 'draw'; instances: number };
function recorded(device: { calls: FakeGpuCalls }, passIndex: number): Recorded[] {
  return device.calls.passes[passIndex]!.commands.flatMap((c): Recorded[] =>
    c.method === 'setPipeline'
      ? [{ kind: 'pipeline', label: (c.args[0] as { label: string }).label }]
      : c.method === 'draw'
        ? [{ kind: 'draw', instances: c.args[1] as number }]
        : [],
  );
}

function newPass(device: GPUDevice): GPURenderPassEncoder {
  return device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
}

/** The descriptor the renderer compiled under `label`, found by label rather than call order. */
function findPipeline(device: { calls: FakeGpuCalls }, label: string): GPURenderPipelineDescriptor {
  const desc = device.calls.createRenderPipelineAsync.find((d) => d.label === label);
  if (desc === undefined) throw new Error(`no pipeline created with label ${label}`);
  return desc;
}

/** The renderer with both its pipelines landed, as the passes' declarations would have them. */
async function readyRenderer(device: GPUDevice): Promise<MilkyWayCloudRenderer> {
  const renderer = createMilkyWayCloudRenderer({ device, targetFormat: 'rgba16float' });
  await compiled(device, renderer.starSpec, renderer.dustSpec);
  return renderer;
}

const starBuf = { destroy: vi.fn() } as unknown as GPUBuffer;
const dustBuf = { destroy: vi.fn() } as unknown as GPUBuffer;

function buffers(withDust: boolean): MilkyWayCloudBuffers {
  return { starBuf, starCount: 5, dustBuf: withDust ? dustBuf : null, dustCount: withDust ? 3 : 0 };
}

/**
 * Mutually-distinct tuning values, none equal to any calibration default, so
 * the uniform-packing test below can tell each lane apart — a knob written into
 * the wrong slot would silently change a different aspect of the look.
 * `aggregateDivisor` sizes the offscreen rather than riding the uniform buffer,
 * so it is here only to satisfy the type.
 */
const TUNING = {
  starSizeScale: 3.25,
  exposure: 0.017,
  starPxMin: 2.5,
  starPxMax: 96,
  softness: 0.75,
  lodApparent: 0.005,
  aggregateDivisor: 3,
  // Never read by the renderer (it feeds generation, not the uniform pack
  // this draw-args fixture exercises) — present only because `tuning` is
  // typed as the full `MilkyWayCloudTuning` shape.
  starCount: 150000,
};

function drawArgs(withDust: boolean): MilkyWayCloudDrawArgs {
  return {
    vp: new Float32Array(16).fill(7),
    viewportPx: [1920, 1080],
    pxPerRad: 1000,
    camPosModel: [11, 22, 33],
    model: Float32Array.from({ length: 16 }, (_, i) => i + 100),
    fadeAlpha: 0.5,
    tuning: TUNING,
    buffers: buffers(withDust),
  };
}

describe('createMilkyWayCloudRenderer — pipeline blend states', () => {
  it('star pipeline blends one/one additive on color and alpha', async () => {
    const device = fakeGpuDevice();
    await readyRenderer(device);
    const star = findPipeline(device, 'milkyWayCloud-star-pipeline');
    const blend = Array.from(star.fragment!.targets!)[0]!.blend!;
    expect(blend.color).toEqual({ srcFactor: 'one', dstFactor: 'one', operation: 'add' });
    expect(blend.alpha).toEqual({ srcFactor: 'one', dstFactor: 'one', operation: 'add' });
  });

  it('dust pipeline blends srcFactor dst / dstFactor zero on color and zero/one on alpha', async () => {
    const device = fakeGpuDevice();
    await readyRenderer(device);
    const dust = findPipeline(device, 'milkyWayCloud-dust-pipeline');
    const blend = Array.from(dust.fragment!.targets!)[0]!.blend!;
    // The load-bearing multiply: src*dst on colour multiplies the sprite's
    // transmittance onto whatever light is already in the HDR target; the alpha
    // channel passes dst through (0*src + 1*dst) so it stays untouched.
    expect(blend.color).toEqual({ srcFactor: 'dst', dstFactor: 'zero', operation: 'add' });
    expect(blend.alpha).toEqual({ srcFactor: 'zero', dstFactor: 'one', operation: 'add' });
  });
});

describe('createMilkyWayCloudRenderer — colour target', () => {
  it('bakes the given targetFormat into both pipeline colour targets', async () => {
    const device = fakeGpuDevice();
    await readyRenderer(device);
    for (const label of ['milkyWayCloud-star-pipeline', 'milkyWayCloud-dust-pipeline']) {
      const desc = findPipeline(device, label);
      const target = Array.from(desc.fragment!.targets!)[0]!;
      expect(target!.format).toBe('rgba16float');
    }
  });
});

describe('createMilkyWayCloudRenderer — vertex layout & depth', () => {
  it('both pipelines take the instance buffer at arrayStride GEN_RECORD_BYTES', async () => {
    const device = fakeGpuDevice();
    await readyRenderer(device);
    for (const label of ['milkyWayCloud-star-pipeline', 'milkyWayCloud-dust-pipeline']) {
      const desc = findPipeline(device, label);
      // Slot 0 is the shared corner quad (stride 8); slot 1 is the per-instance
      // generated record.
      const instanceLayout = Array.from(desc.vertex.buffers!)[1]!;
      expect(instanceLayout.arrayStride).toBe(GEN_RECORD_BYTES);
      expect(instanceLayout.stepMode).toBe('instance');
    }
  });

  it('neither pipeline declares depthStencil', async () => {
    const device = fakeGpuDevice();
    await readyRenderer(device);
    for (const label of ['milkyWayCloud-star-pipeline', 'milkyWayCloud-dust-pipeline']) {
      const desc = findPipeline(device, label);
      expect(desc.depthStencil).toBeUndefined();
    }
  });
});

describe('createMilkyWayCloudRenderer — the two entry points', () => {
  // Stars and dust render into DIFFERENT targets (mw-aggregate vs hdr), so each
  // entry point must issue only its own pipeline — a star draw leaking into the
  // dust pass would put multiplicative-transmittance quads in the additive
  // offscreen, and vice versa. Their relative ORDER comes from FRAME_ORDER
  // plus the Layer's own `passes`, not this module's concern.
  it('drawStars records only the star pipeline', async () => {
    const device = fakeGpuDevice();
    const renderer = await readyRenderer(device);

    renderer.drawStars(newPass(device), drawArgs(true));
    expect(recorded(device, 0)).toEqual([
      { kind: 'pipeline', label: 'milkyWayCloud-star-pipeline' },
      { kind: 'draw', instances: 5 },
    ]);
  });

  it('drawDust records only the dust pipeline, and is a no-op when dustBuf is null', async () => {
    const device = fakeGpuDevice();
    const renderer = await readyRenderer(device);

    renderer.drawDust(newPass(device), drawArgs(true));
    expect(recorded(device, 0)).toEqual([
      { kind: 'pipeline', label: 'milkyWayCloud-dust-pipeline' },
      { kind: 'draw', instances: 3 },
    ]);

    // A generation that carved no dust layout must record nothing at all — not
    // even a pipeline bind, or the executor would open a pass for an empty draw.
    renderer.drawDust(newPass(device), drawArgs(false));
    expect(recorded(device, 1)).toEqual([]);
  });

  // The two passes cannot share a uniform buffer: queue writes are ordered
  // against submit, not against the passes encoded between them, so a shared
  // buffer would give both passes whichever write landed last — silently
  // feeding the star pass the dust pass's (full-res) viewport.
  it('writes each pass its own uniform buffer', async () => {
    const device = fakeGpuDevice();
    const renderer = await readyRenderer(device);
    const pass = newPass(device);

    renderer.drawStars(pass, drawArgs(true));
    renderer.drawDust(pass, drawArgs(true));

    const starTarget = device.calls.writeBuffer[0]!.buffer;
    const dustTarget = device.calls.writeBuffer[1]!.buffer;
    expect(starTarget).not.toBe(dustTarget);
  });
});

describe('createMilkyWayCloudRenderer — uniform packing', () => {
  it('packs model at f32 20..35, camRight at 36..39, and the params scalars', async () => {
    const device = fakeGpuDevice();
    const renderer = await readyRenderer(device);
    const pass = newPass(device);
    const args = drawArgs(true);
    renderer.drawStars(pass, args);

    const payload = device.calls.writeBuffer[0]!.data as Float32Array;
    const f32 =
      payload instanceof Float32Array
        ? payload
        : new Float32Array((payload as ArrayBufferView).buffer);

    // model matrix occupies f32 20..35.
    expect(Array.from(f32.slice(20, 36))).toEqual(Array.from(args.model));
    // camPosModel.xyz at 36..38 (39 is the vec4 pad); 40..43 is the reserved
    // slot the retired camUp basis used to hold, and must stay zero.
    expect(Array.from(f32.slice(36, 44))).toEqual([11, 22, 33, 0, 0, 0, 0, 0]);
    // params0 = (fadeAlpha, exposure, modelScale, softness). The four tuning
    // lanes carry the caller's LIVE settings values, not calibration
    // constants — that is what makes a DebugPanel slider take effect.
    expect(f32[44]).toBeCloseTo(0.5);
    expect(f32[45]).toBeCloseTo(TUNING.exposure);
    expect(f32[46]).toBeCloseTo(MILKY_WAY_MODEL_SCALE);
    expect(f32[47]).toBeCloseTo(TUNING.softness);
    // params1 = (starPxMin, starPxMax, starSizeScale, lodApparent).
    expect(f32[48]).toBeCloseTo(TUNING.starPxMin);
    expect(f32[49]).toBeCloseTo(TUNING.starPxMax);
    expect(f32[50]).toBeCloseTo(TUNING.starSizeScale);
    expect(f32[51]).toBeCloseTo(TUNING.lodApparent);
  });
});
