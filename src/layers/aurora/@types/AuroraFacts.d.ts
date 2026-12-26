/** What the Layer publishes into `state.engine.aurora`: the band bake's progress, for the
 *  debug panel's status line. */
export type AuroraFacts = {
  readonly bandBaking: boolean;
  /** How long the last finished bake took, seeding to the GPU done; null before one. */
  readonly bandBakeMs: number | null;
};
