import type { EYE_PARAMS } from '../../src/params/data/eyeParams.constant';

/** The id of every row of the table, as literals. */
export type ParamId = (typeof EYE_PARAMS)[number]['id'];
