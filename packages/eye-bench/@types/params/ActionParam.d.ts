import type { ParamActionName } from './ParamActionName';
import type { ParamBase } from './ParamBase';

/** A button. */
export type ActionParam = ParamBase & {
  readonly kind: 'action';
  readonly action: ParamActionName;
};
