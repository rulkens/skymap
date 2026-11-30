import type { ParamBase } from './ParamBase';
import type { ParamGroup } from './ParamGroup';

/** A boolean the panel edits with a pill; a link writes it as 1 or 0. */
export type ToggleParam = ParamBase & {
  readonly kind: 'toggle';
  readonly default: boolean;
  /** The row it hangs under (the part tree, `MODEL_PARTS`): an off row disables every row under it. */
  readonly parent?: string;
  /** The panel group whose header holds its pill (a part tree row that heads a Model step). */
  readonly step?: ParamGroup;
  /** The colour row (`ColourParam`) whose swatch sits beside the pill: a part's look. */
  readonly colour?: string;
};
