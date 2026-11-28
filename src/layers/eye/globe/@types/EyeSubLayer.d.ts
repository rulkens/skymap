/** One row of the eye's sub-layer table: a part of the model that draws, and is toggled, as one. */
export type EyeSubLayer = {
  readonly id: string;
  /** Its toggle's name in the bench panel. */
  readonly label: string;
  /** The bench link's query key. */
  readonly urlKey: string;
  /** Drawn unless switched off. */
  readonly default: boolean;
  /** The GLB nodes it owns: every primitive of each is parsed into its surfaces; a node the file
   * lacks is skipped. */
  readonly nodes: readonly string[];
};
