import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';

/** Disc radii. The version 1 editor put a width handle about every `HANDLE_SPACING` of arc. */
const HANDLE_SPACING = 0.1;
const REACH = 0.25;
/** A width this far from a neighbour's was set by hand: tracers' widths run smoothly. */
const JUMP = 0.1;

/**
 * The widths a densely noded curve was meant to have. The version 1 editor set a width on one
 * node, leaving the hidden nodes beside it as they were: between two widths set by hand those are
 * redrawn, and any other bump shorter than an arm width is dropped.
 */
export function repairWidths(nodes: readonly GalaxyCurveNode[]): GalaxyCurveNode[] {
  const along = [0];
  const handles = new Set([0, nodes.length - 1]);
  let run = 0;
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1]!;
    const b = nodes[i]!;
    const step = Math.hypot(b.radius - a.radius, (b.angle - a.angle) * b.radius);
    along.push(along[i - 1]! + step);
    run += step;
    if (run >= HANDLE_SPACING) {
      handles.add(i);
      run = 0;
    }
  }
  const jumps = (i: number, j: number): boolean => {
    const a = nodes[i]!.width;
    const b = nodes[j]?.width ?? a;
    return Math.abs(a - b) > JUMP * Math.max(a, b);
  };
  const hand = [...handles].filter((i) => jumps(i, i - 1) || jumps(i, i + 1)).sort((a, b) => a - b);

  return nodes.map((node, i) => {
    if (hand.includes(i)) return node;
    const before = hand.filter((h) => h < i).at(-1);
    const after = hand.find((h) => h > i);
    if (before !== undefined && after !== undefined && along[after]! - along[before]! <= REACH) {
      const t = (along[i]! - along[before]!) / (along[after]! - along[before]! || 1);
      const from = nodes[before]!.width;
      return { ...node, width: from + (nodes[after]!.width - from) * t };
    }
    const near = nodes
      .filter((_, k) => Math.abs(along[k]! - along[i]!) <= node.width / 2)
      .map((n) => n.width)
      .sort((a, b) => a - b);
    let width = near[Math.floor(near.length / 2)]!;
    // A lone width set by hand fades into its surroundings over its own width.
    for (const h of [before, after]) {
      if (h === undefined) continue;
      const set = nodes[h]!.width;
      const share = 1 - Math.abs(along[i]! - along[h]!) / set;
      if (share > 0) width += (set - width) * share;
    }
    return { ...node, width };
  });
}
