import type { ScratchSize } from './ScratchSize';

/** Per column, the size one record takes in it (`{ floats: 4 }` for a vec4 field); the pool scales it by capacity. */
export type ColumnSizes = Readonly<Record<string, ScratchSize>>;
