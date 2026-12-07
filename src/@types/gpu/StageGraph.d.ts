import type { StagePhase } from './StagePhase';

export type StageGraph<Ctx = void> = {
  /**
   * Every stage of `phase`, in table order, each run iff wanted AND its
   * effective key — its after-edges' tokens followed by its own key — moved.
   * Returns how many ran, so a caller can tell "nothing changed" from a rebuild.
   */
  run(phase: StagePhase, ctx: Ctx): number;
};
