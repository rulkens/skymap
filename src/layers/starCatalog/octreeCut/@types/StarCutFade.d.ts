/** One cut's fade clock, kept CPU-side in the survey ledger. */
export type StarCutFade = {
  /** `null` until the first encode, which snaps every fade to its target. */
  lastMs: number | null;
  /** The last encode wrote uniforms only: the next cut's fade step spans two frames. */
  skipped: boolean;
};
