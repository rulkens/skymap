/** The cache's state as a readout for the workbench HUD and the perf driver. */
export type FieldCacheStatus = {
  /** `direct`: declined or switched off; `settling`: waiting for the eye to hold still. */
  readonly phase: 'direct' | 'settling' | 'building' | 'ready';
  readonly built: number;
  readonly steps: number;
  /** Cube and scratch texture bytes currently allocated. */
  readonly bytes: number;
};
