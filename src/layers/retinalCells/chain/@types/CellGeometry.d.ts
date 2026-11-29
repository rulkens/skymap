import type { EyeMeshPart } from '../../../../@types/eye/EyeMeshPart';

/** A cell GLB's parts by their part id (micrometres, nucleus centre at the origin); a part the
 * file lacks is absent. */
export type CellGeometry = Readonly<Record<string, EyeMeshPart>>;
