import type { FlowSettings } from '../../@types/FlowSettings';
import type { ReseedLatch } from './ReseedLatch';

/**
 * What the flow layer carries between frames, kept off the renderer: the seed latch, the knobs
 * `reconcileFlowSim` last saw (as scalars, not the settings object, which would hide an in-place
 * mutation), the streamline pulse phase, the RNG salt and the last frame time.
 */
export type FlowSim = {
  readonly reseed: ReseedLatch;
  lastMode: FlowSettings['mode'] | null;
  lastCount: number | null;
  /** Travelling-pulse accumulator: advanced by real seconds * flowSpeed. */
  phase: number;
  /** Salts the per-particle RNG so spawn jitter varies frame to frame; a u32. */
  frame: number;
  /** `nowMs` of the previous dispatch; null until the first (see `flowFrameDeltaSec`). */
  lastNowMs: number | null;
};
