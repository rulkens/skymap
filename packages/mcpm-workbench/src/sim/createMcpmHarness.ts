/**
 * createMcpmHarness — the host that turns the mcpm WESL kernels into a
 * stepping simulation: device, buffers, explicit layouts, seeding, and the
 * per-step propagate → decay encode.
 *
 * Bind-group layouts are EXPLICIT, never 'auto': 'auto' dedupes entries, and
 * the deposit ping-pong needs two bind groups that differ only in which
 * physical buffer sits at slot 0.
 */
import type { SimLaneCounts } from '../../@types/sim/SimLaneCounts';
import { AGENT_LANES } from './agentLanes.constant';
import type { AgentInitMode } from '../../@types/sim/AgentInitMode';
import type { McpmStep } from '../../@types/sim/McpmStep';
import type { AgentWeights } from '../../@types/catalog/AgentWeights';
import type { CatalogPoints } from '../../@types/catalog/CatalogPoints';
import type { GridBox } from '../../@types/grid/GridBox';
import type { GridElement } from '../../@types/grid/GridElement';
import type { HistogramPass } from '../../@types/sim/HistogramPass';
import type { HistogramReadback } from '../../@types/sim/HistogramReadback';
import type { McpmHarness } from '../../@types/sim/McpmHarness';
import type { McpmParams } from '../../@types/sim/McpmParams';
import type { GpuContext } from '../../../shared/src/@types/rendering/GpuContext';
import { createShaderModuleWithDevLog } from '../../../shared/src/services/gpu/shaderCompileLogger';
import propagateSource from '../../../../src/services/gpu/shaders/mcpm/propagate.wesl?static';
import decaySource from '../../../../src/services/gpu/shaders/mcpm/decay.wesl?static';
import histogramSource from '../../../../src/services/gpu/shaders/mcpm/histogram.wesl?static';
import traceFlushSource from '../../../../src/services/gpu/shaders/mcpm/traceFlush.wesl?static';
import { buildOverlayCatalog } from '../catalog/buildOverlayCatalog';
import { cullPointsToBox } from '../catalog/cullPointsToBox';
import { createGridBuffers } from './createGridBuffers';
import { decayDispatch } from './decayDispatch';
import { encodeHistogram } from './encodeHistogram';
import { encodeDepositWarmup } from './encodeDepositWarmup';
import { encodeStep } from './encodeStep';
import { traceScale } from './traceScale';
import { advanceTraceDebt } from './advanceTraceDebt';
import { writeMcpmUniforms } from './writeMcpmUniforms';
import { planGridBudget } from './memory/planGridBudget';
import { readbackHistogram } from './readbackHistogram';
import { readbackTrace } from './readbackTrace';
import { seedAgents } from './seedAgents';
import { specializeGridElement } from './specializeGridElement';
import { AGENT_COUNT_STEP } from './agentCountStep.constant';
import { PROPAGATE_ROWS_PER_SLICE } from './propagateRowsPerSlice.constant';
import { MAX_OWED_TRACE_DECAYS } from './maxOwedTraceDecays.constant';
import { TRACE_SCALE_FIELD } from './traceScaleField.constant';
import { propagateRunCount } from './propagateRunCount';
import { createAgentSort } from './sort/createAgentSort';
import { AGENT_SORT_INTERVAL } from './sort/agentSortInterval.constant';
import { createStorageBindGroupLayout } from '../utils/gpu/createStorageBindGroupLayout';
import { PROPAGATE_DISPATCH } from './propagateDispatch.constant';
import { computeLimitShortfall } from './computeLimitShortfall';

// io.wesl's @group(1) slot contract: propagate binds 0 and 2..8, decay 0..1, the trace
// flush 2, the histogram pass a subset of propagate's — trace, agent positions, and the
// (dead-read) weight lane — at 2, 3, 4, 5, 8. Exported for dispatchSlots.parity.test.ts.
export const PROPAGATE_SLOTS = [0, 2, 3, 4, 5, 6, 7, 8];
export const DECAY_SLOTS = [0, 1];
export const TRACE_FLUSH_SLOTS = [2];
export const HISTOGRAM_STORAGE_SLOTS = [2, 3, 4, 5, 8];

const uniformLayoutFor = (device: GPUDevice, label: string): GPUBindGroupLayout =>
  device.createBindGroupLayout({
    label,
    entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }],
  });

export async function createMcpmHarness(opts: {
  // Task R5: the caller owns "how do you get a GPUDevice" (a canvas/browser
  // concern, one call site) — this function only builds/steps the sim on top of
  // it. Callers ask initGpu for shader-f16 and the propagate kernel's compute
  // limits themselves; see watchSceneSaga's initGpu call for the request shape
  // this harness needs.
  readonly gpu: GpuContext;
  readonly points: CatalogPoints;
  readonly weights: AgentWeights;
  readonly box: GridBox;
  readonly agentCount: number;
  readonly initMode: AgentInitMode;
  readonly seed: number;
}): Promise<McpmHarness> {
  // Every input check runs BEFORE any GPU allocation: a bad count or an empty
  // selection must fail without leaking buffers already created downstream.
  //
  // catalogBounds and the seeder both misbehave silently on an empty selection
  // (every tier excluded), so refuse it here rather than fit a grid to nothing.
  if (opts.points.count === 0) {
    throw new Error('createMcpmHarness: no catalog points — every source tier is excluded');
  }
  // Mirrors seedAgents' own check: enforced here too so a bad count is refused
  // before any GPU allocation, not after createGridBuffers has already run.
  if (opts.agentCount < AGENT_COUNT_STEP || opts.agentCount % AGENT_COUNT_STEP !== 0) {
    throw new Error(
      `createMcpmHarness: agentCount must be a positive multiple of ${AGENT_COUNT_STEP}`,
    );
  }

  // A manual box can crop the catalog (the fork's box always covers all its
  // data, skymap's doesn't) — cull ONCE, here, before anything downstream sizes a
  // buffer or reads a count, so nDataPoints/agentBufferLength/the histogram
  // normalization all agree with what seedAgents actually seeds.
  // Survivors keep their pre-cull weights: the port never culls, and rescaling would let a
  // cropped box re-inflate the points left inside it.
  const culled = cullPointsToBox(opts.points, opts.weights, opts.box);
  // The Galaxies overlay previews the RAW loaded set, in-box or not — a data
  // preview, not the sim's readout, so it gets its own voxel-space lanes over
  // `opts.points`/`opts.weights` rather than `culled`'s. Pure CPU-side math; the GPU
  // buffers it feeds are built below once `device` exists.
  const overlayCatalog = buildOverlayCatalog(opts.points, opts.weights, opts.box);

  const { gpu } = opts;
  const { device } = gpu;
  // initGpu clamps each requested limit to the adapter's, so a short adapter would
  // otherwise surface only as an invalid pipeline and a sim that never moves.
  const shortfall = computeLimitShortfall(device.limits, {
    maxStorageBuffersPerShaderStage: PROPAGATE_SLOTS.length,
    maxComputeInvocationsPerWorkgroup: PROPAGATE_DISPATCH.invocationsPerGroup,
  });
  if (shortfall) {
    const { limit, needed, available } = shortfall;
    throw new Error(
      `createMcpmHarness: the sim needs ${limit} >= ${needed}; this device allows ${available}.`,
    );
  }

  // The device's own answer picks the element, so the flag and the device can
  // never disagree — there is deliberately no user toggle.
  const element: GridElement = device.features.has('shader-f16') ? 'f16' : 'f32';

  const agentBufferLength = culled.points.count + opts.agentCount;
  const lanes: SimLaneCounts = { agentCount: opts.agentCount, pointCount: culled.points.count };
  const budget = planGridBudget(opts.box, lanes, element, device.limits);
  if (budget.refusal) {
    const { buffer, requestedBytes, limitBytes, maxLongAxis } = budget.refusal;
    throw new Error(
      `createMcpmHarness: ${buffer} needs ${requestedBytes} bytes, over this device's ` +
        `${limitBytes}-byte limit. Largest long axis that fits: ${maxLongAxis}.`,
    );
  }

  // Raw, not specialised: propagate reaches the grids only as gridWords.wesl's u32 words,
  // so it has no GridElem alias to rewrite; GRID_ELEM_PACKED carries the element instead.
  const propagateModule = createShaderModuleWithDevLog(
    device,
    propagateSource.code,
    'mcpm-propagate',
  );
  const decayModule = createShaderModuleWithDevLog(
    device,
    specializeGridElement(decaySource.code, element),
    'mcpm-decay',
  );
  // histogram.wesl transitively imports io::trace (via grid::loadTrace), so it needs the
  // same f16/f32 GridElem specialization as decay, even though it declares no
  // GridElem-typed storage of its own.
  const histogramModule = createShaderModuleWithDevLog(
    device,
    specializeGridElement(histogramSource.code, element),
    'mcpm-histogram',
  );
  const traceFlushModule = createShaderModuleWithDevLog(
    device,
    specializeGridElement(traceFlushSource.code, element),
    'mcpm-trace-flush',
  );

  const uniformLayout = uniformLayoutFor(device, 'mcpm-uniform-layout');
  const propagateLayout = createStorageBindGroupLayout(
    device,
    'mcpm-propagate-layout',
    PROPAGATE_SLOTS,
  );
  const decayLayout = createStorageBindGroupLayout(device, 'mcpm-decay-layout', DECAY_SLOTS);
  const traceFlushLayout = createStorageBindGroupLayout(
    device,
    'mcpm-trace-flush-layout',
    TRACE_FLUSH_SLOTS,
  );
  // histogram.wesl's own group(1)/group(2): group(0) is McpmUniforms, reused as-is — a
  // second @group(0)@binding(0) uniform does not link (histogram.wesl's header). group(2)
  // is its own set of resources: the sampleRandomly flag plus the histogram-counts/densities
  // buffers — never io.wesl's group(1) contract.
  const histogramStorageLayout = createStorageBindGroupLayout(
    device,
    'mcpm-histogram-storage-layout',
    HISTOGRAM_STORAGE_SLOTS,
  );
  const histogramOwnLayout = device.createBindGroupLayout({
    label: 'mcpm-histogram-own-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
    ],
  });

  const propagatePipelineLayout = device.createPipelineLayout({
    bindGroupLayouts: [uniformLayout, propagateLayout],
  });
  const decayPipelineLayout = device.createPipelineLayout({
    bindGroupLayouts: [uniformLayout, decayLayout],
  });
  const propagatePipelineWith = (
    label: string,
    constants: Record<string, number>,
  ): GPUComputePipeline =>
    device.createComputePipeline({
      label,
      layout: propagatePipelineLayout,
      compute: {
        module: propagateModule,
        entryPoint: 'cs',
        constants: { ...constants, GRID_ELEM_PACKED: element === 'f16' ? 1 : 0 },
      },
    });
  const propagatePipeline = propagatePipelineWith('mcpm-propagate', {});
  // Frozen-deposit mode's propagate, which senses the deposit and never writes it.
  const frozenPropagatePipeline = propagatePipelineWith('mcpm-propagate-frozen', {
    FROZEN_DEPOSIT: 1,
  });
  const decayPipeline = device.createComputePipeline({
    label: 'mcpm-decay',
    layout: decayPipelineLayout,
    compute: { module: decayModule, entryPoint: 'cs' },
  });
  const traceFlushPipeline = device.createComputePipeline({
    label: 'mcpm-trace-flush',
    layout: device.createPipelineLayout({ bindGroupLayouts: [uniformLayout, traceFlushLayout] }),
    compute: { module: traceFlushModule, entryPoint: 'cs' },
  });
  const histogramPipeline = device.createComputePipeline({
    label: 'mcpm-histogram',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [uniformLayout, histogramStorageLayout, histogramOwnLayout],
    }),
    compute: { module: histogramModule, entryPoint: 'cs' },
  });

  const buffers = createGridBuffers(device, opts.box, lanes, element);
  const agentSort = createAgentSort({
    device,
    buffers,
    box: opts.box,
    nDataPoints: culled.points.count,
    runCount: propagateRunCount(agentBufferLength),
  });

  // A one-time upload, separate from `buffers.agent*`: the compute kernels never touch
  // these, only createGalaxyOverlayPass's vertex stage reads them, so they don't ride
  // the sim's ping-ponged/COPY_SRC storage usage.
  const overlayLane = (label: string, data: Float32Array): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const overlayBuffers = {
    x: overlayLane('mcpm-overlay-x', overlayCatalog.x),
    y: overlayLane('mcpm-overlay-y', overlayCatalog.y),
    z: overlayLane('mcpm-overlay-z', overlayCatalog.z),
    weight: overlayLane('mcpm-overlay-weight', overlayCatalog.weight),
  };

  const uniformBindGroup = device.createBindGroup({
    label: 'mcpm-uniforms',
    layout: uniformLayout,
    entries: [{ binding: 0, resource: { buffer: buffers.uniform } }],
  });
  // Static, unlike propagate/decay's ping-ponged pair: trace, the agent lanes, and the
  // histogram/densities buffers never swap sides.
  const histogramStorageBindGroup = device.createBindGroup({
    label: 'mcpm-histogram-storage',
    layout: histogramStorageLayout,
    entries: [
      { binding: 2, resource: { buffer: buffers.trace } },
      { binding: 3, resource: { buffer: buffers.agentX } },
      { binding: 4, resource: { buffer: buffers.agentY } },
      { binding: 5, resource: { buffer: buffers.agentZ } },
      { binding: 8, resource: { buffer: buffers.agentWeight } },
    ],
  });
  const histogramOwnBindGroup = device.createBindGroup({
    label: 'mcpm-histogram-own',
    layout: histogramOwnLayout,
    entries: [
      { binding: 0, resource: { buffer: buffers.histogramFlags } },
      { binding: 1, resource: { buffer: buffers.histogram } },
      { binding: 2, resource: { buffer: buffers.densities } },
    ],
  });
  const traceFlushBindGroup = device.createBindGroup({
    label: 'mcpm-trace-flush',
    layout: traceFlushLayout,
    entries: [{ binding: 2, resource: { buffer: buffers.trace } }],
  });

  // The fork's is_a ping-pong: propagate accumulates into the deposit grid that
  // decay reads this step, and decay writes the other one, which the next
  // step's flipped parity hands back to propagate (main.cpp:1107/1162).
  const agentEntries = AGENT_LANES.map((lane, i) => ({
    binding: 3 + i,
    resource: { buffer: buffers[lane.buffer] },
  }));

  const propagateBindGroup = (deposit: GPUBuffer, label: string): GPUBindGroup =>
    device.createBindGroup({
      label,
      layout: propagateLayout,
      entries: [
        { binding: 0, resource: { buffer: deposit } },
        { binding: 2, resource: { buffer: buffers.trace } },
        ...agentEntries,
      ],
    });
  const decayBindGroup = (deposit: GPUBuffer, out: GPUBuffer, label: string): GPUBindGroup =>
    device.createBindGroup({
      label,
      layout: decayLayout,
      entries: [
        { binding: 0, resource: { buffer: deposit } },
        { binding: 1, resource: { buffer: out } },
      ],
    });

  const propagateBindGroups = [
    propagateBindGroup(buffers.depositA, 'mcpm-propagate-a'),
    propagateBindGroup(buffers.depositB, 'mcpm-propagate-b'),
  ] as const;
  const decayBindGroups = [
    decayBindGroup(buffers.depositA, buffers.depositB, 'mcpm-decay-a'),
    decayBindGroup(buffers.depositB, buffers.depositA, 'mcpm-decay-b'),
  ] as const;

  const histogram: HistogramPass = {
    pipeline: histogramPipeline,
    uniformBindGroup,
    storageBindGroup: histogramStorageBindGroup,
    ownBindGroup: histogramOwnBindGroup,
    countsBuffer: buffers.histogram,
    gridZ: Math.ceil(propagateRunCount(agentBufferLength) / PROPAGATE_ROWS_PER_SLICE),
  };

  let parity: 0 | 1 = 0;
  let iteration = 0;
  // Steps whose trace decay is still owed: the trace is stored times traceScale(owedDecays).
  // Every trace reader flushes first, so only the steps themselves see a scaled trace.
  let owedDecays = 0;
  // Frozen-deposit mode. At the fixed point of the normal step, the deposit side
  // propagate binds holds D* + S (converged field plus catalog deposits; what agents
  // sense) and the other side holds D* (what decay writes). The warm-up leaves both
  // there, and frozen steps hold parity still so they stay put; a normal step afterwards
  // flips onto D* and carries on as if never frozen.

  const flipParity = (): void => {
    parity = parity === 0 ? 1 : 0;
  };
  const stepWith = (
    propagate: GPUComputePipeline,
    decays: boolean,
    nAgents: number,
    addScale: number,
  ): McpmStep => ({
    propagatePipeline: propagate,
    decayPipeline,
    uniformBuffer: buffers.uniform,
    uniformBindGroup,
    propagateBindGroup: propagateBindGroups[parity],
    decayBindGroup: decayBindGroups[parity],
    box: opts.box,
    nDataPoints: culled.points.count,
    nAgents,
    iteration,
    traceScale: addScale,
    decays,
  });

  // Divides the owed scale out of the trace. Only that one uniform field changes; the next
  // step rewrites them all.
  function flushTrace(): void {
    if (owedDecays === 0) return;
    const scale = new Float32Array([traceScale(owedDecays)]);
    device.queue.writeBuffer(buffers.uniform, TRACE_SCALE_FIELD * 4, scale);
    const encoder = device.createCommandEncoder({ label: 'mcpm-trace-flush' });
    const pass = encoder.beginComputePass({ label: 'mcpm-trace-flush' });
    pass.setBindGroup(0, uniformBindGroup);
    pass.setPipeline(traceFlushPipeline);
    pass.setBindGroup(1, traceFlushBindGroup);
    pass.dispatchWorkgroups(...decayDispatch(opts.box.dims));
    pass.end();
    device.queue.submit([encoder.finish()]);
    owedDecays = 0;
  }

  function uploadAgents(mode: AgentInitMode, seed: number): void {
    const seeded = seedAgents({
      points: culled.points,
      weights: culled.weights,
      box: opts.box,
      agentCount: opts.agentCount,
      mode,
      seed,
    });
    for (const lane of AGENT_LANES) {
      device.queue.writeBuffer(buffers[lane.buffer], 0, seeded[lane.seeded]);
    }
  }

  function clearBuffers(targets: readonly GPUBuffer[]): void {
    const encoder = device.createCommandEncoder({ label: 'mcpm-clear' });
    for (const target of targets) encoder.clearBuffer(target);
    device.queue.submit([encoder.finish()]);
  }

  uploadAgents(opts.initMode, opts.seed);

  return {
    element,
    box: opts.box,
    gpu,
    traceBuffer: buffers.trace,
    agents: {
      x: buffers.agentX,
      y: buffers.agentY,
      z: buffers.agentZ,
      weight: buffers.agentWeight,
      nDataPoints: culled.points.count,
      count: agentBufferLength,
    },
    // nDataPoints === count here — every lane is a raw catalog row, no free
    // agents follow — so galaxyOverlayPass's draw call (which uses agents.nDataPoints)
    // draws the whole RAW set unchanged.
    overlayAgents: {
      x: overlayBuffers.x,
      y: overlayBuffers.y,
      z: overlayBuffers.z,
      weight: overlayBuffers.weight,
      nDataPoints: opts.points.count,
      count: opts.points.count,
    },
    warmUpDeposit(params: McpmParams): void {
      // Flips like a normal step, so the last iteration leaves D* + S on `parity`. No agent
      // runs, so the trace neither gains nor owes anything.
      flipParity();
      const warmup = stepWith(propagatePipeline, true, 0, traceScale(owedDecays));
      writeMcpmUniforms(device, warmup, params);
      const encoder = device.createCommandEncoder({ label: 'mcpm-deposit-warmup' });
      encodeDepositWarmup(encoder, warmup);
      device.queue.submit([encoder.finish()]);
    },
    step(params: McpmParams, frozen: boolean): void {
      // A normal step flips BEFORE encoding, as the fork does at the top of its propagate
      // block; a frozen one holds still, so propagate keeps sensing D* + S on `parity`.
      if (!frozen) flipParity();
      const debt = advanceTraceDebt(owedDecays, MAX_OWED_TRACE_DECAYS);
      const step = frozen
        ? stepWith(frozenPropagatePipeline, false, opts.agentCount, debt.addScale)
        : stepWith(propagatePipeline, true, opts.agentCount, debt.addScale);
      const encoder = device.createCommandEncoder({ label: 'mcpm-step' });
      // Reset and a new harness restart iteration at 0, so their first step sorts.
      if (iteration % AGENT_SORT_INTERVAL === 0) agentSort.encode(encoder);
      encodeStep(device, encoder, step, params);
      device.queue.submit([encoder.finish()]);
      iteration += 1; // the fork increments at the END of the frame
      owedDecays = debt.owedAfter;
      if (debt.flushes) flushTrace();
    },
    flushTrace,
    clearTrace(): void {
      clearBuffers([buffers.trace]);
      owedDecays = 0;
    },
    reset(mode: AgentInitMode, seed: number): void {
      uploadAgents(mode, seed);
      clearBuffers([buffers.depositA, buffers.depositB, buffers.trace]);
      iteration = 0;
      owedDecays = 0;
    },
    dispose(): void {
      // The device stays alive because the harness never acquired it — it only reads
      // opts.gpu.device (post-R5). disposeScene() tears down the render graph and
      // this harness together, so ownership isn't "outlives", it's "never owned".
      buffers.destroy();
      agentSort.destroy();
      for (const buffer of Object.values(overlayBuffers)) buffer.destroy();
    },
    readbackTrace() {
      flushTrace();
      return readbackTrace(device, buffers.trace, opts.box, element);
    },
    readHistogram(sampleRandomly: boolean): Promise<HistogramReadback> {
      flushTrace();
      device.queue.writeBuffer(buffers.histogramFlags, 0, new Int32Array([sampleRandomly ? 1 : 0]));
      const encoder = device.createCommandEncoder({ label: 'mcpm-histogram' });
      encodeHistogram(encoder, histogram);
      device.queue.submit([encoder.finish()]);
      return readbackHistogram(device, buffers.histogram, buffers.densities, culled.points.count);
    },
  };
}
