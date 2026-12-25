import type { ReactNode } from 'react';
import type { GalaxyOutline } from '../../../../../../src/@types/galaxy/GalaxyOutline';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import type { TraceDragTarget } from '../../../../@types/trace/TraceDragTarget';
import { ellipsePoint } from '../../utils/ellipsePoint';

export type TraceEllipseShapeProps = {
  readonly index: number;
  readonly kind: 'bulge' | 'bar';
  readonly ellipse: GalaxyOutline;
  readonly frame: PanelFrame;
  readonly px: number;
  readonly selected: boolean;
  readonly onGrab: (target: TraceDragTarget, e: React.PointerEvent<SVGElement>) => void;
};

function TraceEllipseShape({
  index,
  kind,
  ellipse,
  frame,
  px,
  ...props
}: TraceEllipseShapeProps): ReactNode {
  const colour = kind === 'bulge' ? 'var(--structure-bulge)' : 'var(--structure-bar)';
  const centred = { x: 0, y: 0, ...ellipse };
  let near = 0;
  const points = Array.from({ length: 97 }, (_, i) => {
    const p = ellipsePoint(centred, i / 96, near);
    near = p.angle;
    return frame.toPanel(p.angle, p.radius).join(' ');
  });
  const handles = [
    { part: 'a' as const, at: ellipsePoint(centred, 0) },
    { part: 'b' as const, at: ellipsePoint(centred, 0.25) },
  ];
  return (
    <g>
      <path
        d={`M${points.join('L')}`}
        fill="none"
        stroke={colour}
        strokeWidth={props.selected ? 3 : 1.8}
        vectorEffect="non-scaling-stroke"
      />
      {handles.map(({ part, at }) => {
        const [x, y] = frame.toPanel(at.angle, at.radius);
        return (
          <circle
            key={part}
            data-handle={`outline-${index}-${part}`}
            cx={x}
            cy={y}
            r={6 * px}
            fill={colour}
            stroke="var(--structure-shade)"
            vectorEffect="non-scaling-stroke"
            onPointerDown={(e) => props.onGrab({ type: 'ellipse', index, part }, e)}
          />
        );
      })}
    </g>
  );
}

export default TraceEllipseShape;
