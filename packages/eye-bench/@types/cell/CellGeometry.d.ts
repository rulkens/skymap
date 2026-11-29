import type { EyeMeshPart } from '../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { CellPartId } from './CellPartId';

/** The cell GLB's parts (micrometres, nucleus centre at the origin); a part the file lacks is absent. */
export type CellGeometry = Partial<Record<CellPartId, EyeMeshPart>>;
