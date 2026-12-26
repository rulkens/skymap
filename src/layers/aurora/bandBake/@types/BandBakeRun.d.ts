import type { Materialized } from '../../../../@types/rendering/resources/Materialized';
import type { AuroraBand } from '../../band/@types/AuroraBand';
import type { BandBakeWorkSpecs } from './BandBakeWorkSpecs';
import type { BandGrid } from './BandGrid';

/** One bake's GPU objects and step counts: what its encoders and dispatches are handed. */
export type BandBakeRun = {
  /** Fine fluid steps, and band solver steps, between two stages. */
  readonly stepsPerStage: number;
  readonly bandStepsPerStage: number;
  readonly work: Materialized<BandBakeWorkSpecs>;
  readonly points: readonly [GPUBuffer, GPUBuffer];
  readonly dyes: readonly [GPUBuffer, GPUBuffer];
  readonly band: BandGrid;
  readonly fine: BandGrid;
  /** Uniforms: a `Grid` per jump and per stage written, a `Kept` per stage, a `Flood` per jump. */
  readonly jumpGrids: readonly GPUBuffer[];
  readonly stageGrids: readonly GPUBuffer[];
  readonly kept: readonly GPUBuffer[];
  readonly floods: readonly GPUBuffer[];
  /** What the bake fills and hands over. */
  readonly output: AuroraBand;
};
