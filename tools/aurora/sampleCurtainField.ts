/**
 * sampleCurtainField — bilinear read of one staggered field at a point in cell units: periodic
 * along the strip, clamped at the walls across it. `originAlong`/`originAcross` say where the
 * field's first sample sits inside its cell (0.5 for a centre, 0 for a low face).
 */

export function sampleCurtainField(
  field: Float64Array,
  width: number,
  originAlong: number,
  originAcross: number,
  along: number,
  across: number,
): number {
  const rows = field.length / width;
  const gridAlong = along - originAlong;
  const gridAcross = Math.min(Math.max(across - originAcross, 0), rows - 1);
  const col = Math.floor(gridAlong);
  const row = Math.min(Math.floor(gridAcross), rows - 2);
  const alongWeight = gridAlong - col;
  const acrossWeight = gridAcross - row;
  const lowCol = ((col % width) + width) % width;
  const highCol = (lowCol + 1) % width;
  const lowRow = row * width;
  const highRow = lowRow + width;
  return (
    (field[lowRow + lowCol]! * (1 - alongWeight) + field[lowRow + highCol]! * alongWeight) *
      (1 - acrossWeight) +
    (field[highRow + lowCol]! * (1 - alongWeight) + field[highRow + highCol]! * alongWeight) *
      acrossWeight
  );
}
