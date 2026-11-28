import type { ChoiceOption } from './ChoiceOption';
import type { ParamBase } from './ParamBase';

/** One of a few named options, picked from a dropdown; a link writes the option's value. */
export type ChoiceParam = ParamBase & {
  readonly kind: 'choice';
  readonly options: readonly ChoiceOption[];
  readonly default: string;
};
