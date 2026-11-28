import type { ChoiceOption } from './ChoiceOption';
import type { ParamBase } from './ParamBase';

/** One of a few named options, picked from a dropdown; a link writes the option's value. */
export type ChoiceParam = ParamBase & {
  readonly kind: 'choice';
  readonly options: readonly ChoiceOption[];
  readonly default: string;
  /** Drawn in its section's header instead of as a row, as the MCPM workbench's Rendering picks its renderer. */
  readonly inSectionHeader?: true;
};
