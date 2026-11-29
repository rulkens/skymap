import type { ParamBase } from './ParamBase';

/** A boolean the panel edits with a pill; a link writes it as 1 or 0. */
export type ToggleParam = ParamBase & {
  readonly kind: 'toggle';
  readonly default: boolean;
  /** The row it nests under (the part tree, `MODEL_PARTS`): a row with rows under it is a fold
   * whose header holds its pill, and an off row disables every row under it. */
  readonly parent?: string;
  /** The colour row (`ColourParam`) whose swatch sits beside the pill: a part's look. */
  readonly colour?: string;
};
