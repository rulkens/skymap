/**
 * Where the curtain flipbook stands at one instant of simulation time. The flipbook is read twice,
 * half a loop apart, and the two reads are mixed so that each is at zero weight when its phase
 * wraps: the loop has no visible seam.
 */
export type CurtainLoop = {
  /** Each read's position in the loop, 0..1. */
  readonly firstPhase: number;
  readonly secondPhase: number;
  /** Weight of the second read, 0..1; the first has the rest. */
  readonly secondWeight: number;
  /** How far the pattern has slid along every curtain, as a fraction of one strip length, 0..1. */
  readonly driftStrips: number;
};
