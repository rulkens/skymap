/** A jump flood's jumps over `reach` cells, widest first. */
export function floodJumps(reach: number): number[] {
  const jumps: number[] = [];
  for (let jump = 2 ** Math.ceil(Math.log2(reach)); jump >= 1; jump /= 2) jumps.push(jump);
  // One more pass at 1 removes almost all of a jump flood's stray cells.
  return [...jumps, 1];
}
