import { useState, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import type { TraceDragTarget } from '../../../../@types/trace/TraceDragTarget';
import { widthEnds } from '../../utils/widthEnds';
import TraceTurns from '../TraceTurns/TraceTurns';
import { HANDLE_CLEARANCE_PX } from './data/handleClearancePx.constant';

export type TraceNodeHandlesProps = {
  readonly curve: GalaxyArmCurve;
  readonly index: number;
  readonly node: number | null;
  readonly frame: PanelFrame;
  readonly px: number;
  readonly onGrab: (target: TraceDragTarget, e: React.PointerEvent<SVGElement>) => void;
};

/** The drag handles of the curve being corrected: its points, and the width at the held one. */
function TraceNodeHandles({
  curve,
  index,
  node,
  frame,
  px,
  onGrab,
}: TraceNodeHandlesProps): ReactNode {
  const held = node !== null && curve.nodes[node] ? node : null;
  // The point under the pointer is what the wheel will widen; its squares only preview that.
  const [over, setOver] = useState<number | null>(null);
  const preview = over !== held && over !== null && curve.nodes[over] ? over : null;
  return (
    <TraceTurns wrap={frame.wrap}>
      {/* The squares come first: where they overlap a point, the point wins the press. */}
      {[preview, held].map(
        (at) =>
          at !== null &&
          widthEnds(curve.nodes, at).map((end, side) => {
            const n = curve.nodes[at]!;
            const [cx, cy] = frame.toPanel(n.angle, n.radius);
            let [x, y] = frame.toPanel(end.angle, end.radius);
            let slack = 0;
            // Out from under the point on a band narrower than the handles.
            const reach = Math.hypot(x - cx, y - cy);
            if (reach < HANDLE_CLEARANCE_PX * px && reach > 0) {
              x = cx + ((x - cx) * HANDLE_CLEARANCE_PX * px) / reach;
              y = cy + ((y - cy) * HANDLE_CLEARANCE_PX * px) / reach;
              const at = frame.fromPanel(x, y, n.angle);
              slack =
                Math.hypot(
                  at.radius * Math.cos(at.angle) - n.radius * Math.cos(n.angle),
                  at.radius * Math.sin(at.angle) - n.radius * Math.sin(n.angle),
                ) -
                n.width / 2;
            }
            return (
              <rect
                key={`${at}-${side}`}
                data-handle={at === held ? 'width' : undefined}
                pointerEvents={at === held ? undefined : 'none'}
                x={x - 4 * px}
                y={y - 4 * px}
                width={8 * px}
                height={8 * px}
                fill="var(--structure-width)"
                stroke="var(--structure-shade)"
                vectorEffect="non-scaling-stroke"
                onPointerDown={(e) => onGrab({ type: 'width', curve: index, node: at, slack }, e)}
              />
            );
          }),
      )}
      {curve.nodes.map((n, i) => {
        const [x, y] = frame.toPanel(n.angle, n.radius);
        return (
          <circle
            key={i}
            data-handle={`node-${i}`}
            data-point={i}
            data-curve-index={index}
            onPointerEnter={() => setOver(i)}
            onPointerLeave={() => setOver(null)}
            cx={x}
            cy={y}
            r={(held === i ? 7 : over === i ? 6.5 : 5) * px}
            fill={held === i ? 'var(--structure-line)' : 'var(--structure-point)'}
            stroke="var(--structure-line)"
            vectorEffect="non-scaling-stroke"
            onPointerDown={(e) => onGrab({ type: 'node', curve: index, node: i }, e)}
          />
        );
      })}
    </TraceTurns>
  );
}

export default TraceNodeHandles;
