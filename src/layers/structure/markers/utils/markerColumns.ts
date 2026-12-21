import type { StructureMarkerColumns } from '../@types/StructureMarkerColumns';

/** Empty marker columns with room for `rows` markers. */
export function markerColumns(rows: number): StructureMarkerColumns {
  return {
    positionAndRadius: new Float32Array(rows * 4),
    haloColorAndAlpha: new Float32Array(rows * 4),
    ringColorAndAlpha: new Float32Array(rows * 4),
    pickable: new Float32Array(rows),
  };
}
