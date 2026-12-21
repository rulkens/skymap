/** sampleOval — the OVATION grid's aurora probability (0..1) at a point, bilinear between cells;
 *  longitude wraps, latitude clamps at the poles. */

import { OVAL_GRID_HEIGHT, OVAL_GRID_WIDTH } from '../data/ovalGrid.constants';

export function sampleOval(oval: Uint8Array, longitudeDeg: number, latitudeDeg: number): number {
  const column = longitudeDeg + 180;
  const row = Math.min(Math.max(90 - latitudeDeg, 0), OVAL_GRID_HEIGHT - 1);
  const lowColumn = Math.floor(column);
  const lowRow = Math.min(Math.floor(row), OVAL_GRID_HEIGHT - 2);
  const columnBlend = column - lowColumn;
  const rowBlend = row - lowRow;
  const at = (rowIndex: number, columnIndex: number): number =>
    oval[
      rowIndex * OVAL_GRID_WIDTH +
        (((columnIndex % OVAL_GRID_WIDTH) + OVAL_GRID_WIDTH) % OVAL_GRID_WIDTH)
    ]!;
  const north = at(lowRow, lowColumn) * (1 - columnBlend) + at(lowRow, lowColumn + 1) * columnBlend;
  const south =
    at(lowRow + 1, lowColumn) * (1 - columnBlend) + at(lowRow + 1, lowColumn + 1) * columnBlend;
  return (north * (1 - rowBlend) + south * rowBlend) / 255;
}
