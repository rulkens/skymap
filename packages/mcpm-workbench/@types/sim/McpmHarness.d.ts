import type { AgentBuffers } from './AgentBuffers';
import type { GridBox } from '../grid/GridBox';
import type { GridElement } from '../grid/GridElement';
import type { AgentInitMode } from './AgentInitMode';
import type { HistogramReadback } from './HistogramReadback';
import type { McpmParams } from './McpmParams';
import type { TraceReadback } from './TraceReadback';
import type { GpuContext } from '../../../shared/src/@types/rendering/GpuContext';

/**
 * McpmHarness — the stepping MCPM simulation: GPU buffers, pipelines and the
 * propagate → decay encode. `element` is decided by the device's shader-f16
 * support alone, so the flag and the device can never disagree.
 */
export type McpmHarness = {
  readonly element: GridElement;
  readonly box: GridBox;
  /**
   * The GpuContext the caller acquired via `initGpu` and handed in — the
   * harness never calls `initGpu` itself. Consumers must reuse this rather
   * than calling `initGpu` again on the same canvas: a second call
   * reconfigures the swap chain and drops the compute limits the kernels need.
   */
  readonly gpu: GpuContext;
  /**
   * The trace grid the render passes march. Stays the harness's to destroy —
   * a consumer that outlives a rebuild must re-read it from the new harness.
   */
  readonly traceBuffer: GPUBuffer;
  /**
   * The lanes the agent-splat and sim itself read from — box-culled, same set the deposit
   * seeds from. Same ownership rule as `traceBuffer`; read-only, only the sim's own
   * kernels ever write them.
   */
  readonly agents: AgentBuffers;
  /**
   * The Galaxies overlay's own lanes — every point that survived source/tier load, in-box
   * or not, weighted mean-1 over that same raw population. A preview layer, not the sim's
   * readout: `nDataPoints === count` here, and no compute kernel ever writes them. Same
   * ownership rule as `traceBuffer`.
   */
  readonly overlayAgents: AgentBuffers;
  /**
   * Queues one propagate + decay pair and advances the step counter.
   * `frozen` steps leave the deposit field as it is: run them only after a full
   * `warmUpDeposit` series and with no normal step since (watchDepositWarmupSaga).
   * A step's trace decay is applied lazily, at most MAX_OWED_TRACE_DECAYS steps late (traceScale),
   * so `traceBuffer` holds a scaled trace between flushes: `flushTrace` before reading it.
   * A step at iteration 0, AGENT_SORT_INTERVAL, 2 x AGENT_SORT_INTERVAL… re-sorts the running
   * agents into brick order before it runs: rows move, so a seed reproduces statistics, not bits.
   */
  step(params: McpmParams, frozen: boolean): void;
  /**
   * Applies the trace decay the steps since the last flush still owe, so `traceBuffer` holds
   * what per-step decay would have left. A no-op when none is owed. The harness's own readers call it.
   */
  flushTrace(): void;
  /**
   * Queues one deposit-only iteration (catalog deposits, then the blur; agents and trace
   * untouched). `persistence^n` of the field before n of them is what remains of it.
   */
  warmUpDeposit(params: McpmParams): void;
  /** Zeroes the trace grid only; agents and deposit survive. */
  clearTrace(): void;
  /** Re-seeds agents and zeroes every grid; resets the step counter, so the next step sorts. */
  reset(mode: AgentInitMode, seed: number): void;
  dispose(): void;
  /** Copies the trace grid to the CPU; rejects before allocating if the MAP_READ staging copy would exceed the device's `maxBufferSize`. */
  readbackTrace(): Promise<TraceReadback>;
  /**
   * Runs the histogram pass over the current trace and copies back its counts and
   * per-point densities; `sampleRandomly` toggles its jittered-position mode.
   */
  readHistogram(sampleRandomly: boolean): Promise<HistogramReadback>;
};
