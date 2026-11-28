/** The iris front's outermost radius from the optical axis (mm), from its vertices (xyz mm): its
 * root, where the iris map ends and dilation leaves the tissue in place. */
export function irisRootRadius(positions: Float32Array): number {
  let root = 0;
  for (let at = 0; at + 2 < positions.length; at += 3) {
    root = Math.max(root, Math.hypot(positions[at]!, positions[at + 1]!));
  }
  if (root === 0) throw new Error('irisRootRadius: no iris vertex off the axis');
  return root;
}
