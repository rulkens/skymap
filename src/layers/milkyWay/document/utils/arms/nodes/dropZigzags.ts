import type { GalaxyCurveNode } from '../../../../../../@types/galaxy/GalaxyCurveNode';

/** Disc radii and radians: two opposite corners closer than this are a slip, not the arm's course. */
const SPAN = 0.1;
const CORNER = Math.PI / 4;

/** The nodes without any pair of nearby corners that turn one way and straight back. */
export function dropZigzags(nodes: readonly GalaxyCurveNode[]): GalaxyCurveNode[] {
  const xy = (n: GalaxyCurveNode) =>
    [n.radius * Math.cos(n.angle), n.radius * Math.sin(n.angle)] as const;
  const turn = (i: number): number => {
    const [a, b, c] = [xy(nodes[i - 1]!), xy(nodes[i]!), xy(nodes[i + 1]!)];
    const by = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return Math.atan2(Math.sin(by), Math.cos(by));
  };
  for (let i = 1; i + 2 < nodes.length; i++) {
    const [ax, ay] = xy(nodes[i]!);
    const [bx, by] = xy(nodes[i + 1]!);
    if (Math.hypot(bx - ax, by - ay) > SPAN) continue;
    const first = turn(i);
    const second = turn(i + 1);
    if (first * second < 0 && Math.min(Math.abs(first), Math.abs(second)) > CORNER) {
      return dropZigzags([...nodes.slice(0, i), ...nodes.slice(i + 2)]);
    }
  }
  return [...nodes];
}
