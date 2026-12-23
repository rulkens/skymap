import type { GalaxyArmCurve } from '../../../../../@types/galaxy/GalaxyArmCurve';
import type { GalaxyCurveNode } from '../../../../../@types/galaxy/GalaxyCurveNode';
import { nearestAngle } from '../../../../../utils/math/nearestAngle';
import { removeCurve } from './removeCurve';

const gap = (a: GalaxyCurveNode, b: GalaxyCurveNode): number =>
  Math.hypot(
    a.radius * Math.cos(a.angle) - b.radius * Math.cos(b.angle),
    a.radius * Math.sin(a.angle) - b.radius * Math.sin(b.angle),
  );

/** Joins curve `other` onto `keep` at their closest ends; `other` goes, its spurs move to `keep`. */
export function joinCurves(
  arms: readonly GalaxyArmCurve[],
  keep: string,
  other: string,
): readonly GalaxyArmCurve[] {
  const a = arms.find((c) => c.id === keep);
  const b = arms.find((c) => c.id === other);
  if (!a || !b || keep === other) return arms;
  const options = [a.nodes, [...a.nodes].reverse()].flatMap((head) =>
    [b.nodes, [...b.nodes].reverse()].map((tail) => ({ head, tail })),
  );
  // Ties go to the pair that runs outwards, the contract's node order.
  const best = options.reduce((p, q) =>
    gap(q.head.at(-1)!, q.tail[0]!) < gap(p.head.at(-1)!, p.tail[0]!) ? q : p,
  );
  const shift = nearestAngle(best.tail[0]!.angle, best.head.at(-1)!.angle) - best.tail[0]!.angle;
  const tail = best.tail.map((n) => ({ ...n, angle: n.angle + shift }));
  let nodes = [...best.head, ...tail];
  if (nodes[0]!.radius > nodes.at(-1)!.radius) nodes = nodes.reverse();
  return removeCurve(
    arms.map((c) => {
      if (c.id === keep) return { ...c, parent: c.parent === other ? null : c.parent, nodes };
      return c.parent === other ? { ...c, parent: keep } : c;
    }),
    other,
  );
}
