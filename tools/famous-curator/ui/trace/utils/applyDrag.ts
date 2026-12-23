import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceDragTarget } from '../../../@types/trace/TraceDragTarget';
import { moveNode } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/moveNode';
import { setNodeWidth } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/setNodeWidth';

/**
 * The document after the held thing follows the pointer to `to`, whichever panel it is in.
 * `centre`: the outlines on screen.
 */
export function applyDrag(
  doc: TraceDoc,
  target: TraceDragTarget,
  to: TraceMark,
  centre: readonly GalaxyOutline[] = [],
): TraceDoc {
  if (target.type === 'ellipse') {
    const list = doc.centre ?? centre;
    const e = list[target.index];
    if (!e) return doc;
    const along = Math.max(0.01, to.radius);
    const next = target.part === 'a' ? { ...e, a: along, angle: to.angle } : { ...e, b: along };
    return { ...doc, centre: list.map((old, i) => (i === target.index ? next : old)) };
  }

  const curve = doc.arms?.[target.curve];
  const held = curve?.nodes[target.node];
  if (!curve || !held) return doc;
  const x = to.radius * Math.cos(to.angle);
  const y = to.radius * Math.sin(to.angle);
  let nodes;
  if (target.type === 'width') {
    const distance = Math.hypot(
      x - held.radius * Math.cos(held.angle),
      y - held.radius * Math.sin(held.angle),
    );
    nodes = setNodeWidth(curve.nodes, target.node, 2 * (distance - target.slack));
  } else {
    nodes = moveNode(curve.nodes, target.node, to);
  }
  return { ...doc, arms: doc.arms!.map((c, i) => (i === target.curve ? { ...c, nodes } : c)) };
}
