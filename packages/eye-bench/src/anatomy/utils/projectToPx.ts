/** A point in eye mm to canvas px through a column-major view-projection, or null at or behind the camera. */
export function projectToPx(
  viewProj: Float32Array,
  at: readonly [number, number, number],
  width: number,
  height: number,
): [number, number] | null {
  const m = viewProj;
  const w = m[3]! * at[0] + m[7]! * at[1] + m[11]! * at[2] + m[15]!;
  if (!(w > 0)) return null;
  const x = (m[0]! * at[0] + m[4]! * at[1] + m[8]! * at[2] + m[12]!) / w;
  const y = (m[1]! * at[0] + m[5]! * at[1] + m[9]! * at[2] + m[13]!) / w;
  return [((x + 1) / 2) * width, ((1 - y) / 2) * height];
}
