import type { ParamBase } from './ParamBase';

/** A boolean the panel edits with a pill; a link writes it as 1 or 0. */
export type ToggleParam = ParamBase & {
  readonly kind: 'toggle';
  readonly default: boolean;
};
