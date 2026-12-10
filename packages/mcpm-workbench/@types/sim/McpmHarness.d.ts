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
   * Queues one propagate + decay + histogram triple and advances the step
   * counter. The histogram dispatch runs every step (cheap: only
   * `nDataPoints` invocations do real work) so its GPU-side counts/densities
   * are always fresh; `sampleRandomly` toggles its jittered-position mode.
   * Throttling which steps bother to call `readHistogram` is the caller's job.
   * `frozen` steps leave the deposit field as it is: run them only after a full
   * `warmUpDeposit` series and with no normal step since (watchDepositWarmupSaga).
   * A step at iteration 0, AGENT_SORT_INTERVAL, 2 x AGENT_SORT_INTERVAL… re-sorts the running
   * agents into brick order before it runs: rows move, so a seed reproduces statistics, not bits.
   */
  step(params: McpmParams, sampleRandomly: boolean, frozen: boolean): void;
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
  /** Copies back the last `step()`'s histogram counts + per-point densities. */
  readHistogram(): Promise<HistogramReadback>;
};
