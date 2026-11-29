import type { MODEL_PARTS } from '../../src/model/data/modelParts.constant';

/** The id of every row of the part tree, as literals. */
export type ModelPartId = (typeof MODEL_PARTS)[number]['id'];
