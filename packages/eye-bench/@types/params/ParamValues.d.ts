import type { ParamId } from './ParamId';

/** What the store holds for the table: one entry per id (an action holds null, a choice its option's value). */
export type ParamValues = Record<ParamId, number | boolean | string | null>;
