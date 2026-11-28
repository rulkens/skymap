import type { ParamSection } from './ParamSection';

/** What every row of the parameter table says. */
export type ParamBase = {
  readonly id: string;
  readonly label: string;
  /** The panel section it appears in; absent for a parameter the panel does not show (`ui`). */
  readonly section?: ParamSection;
  /** The link's query key; absent for a value a link cannot set. A value at its default is not written. */
  readonly urlKey?: string;
  /** Hover prose on the row. */
  readonly title?: string;
};
