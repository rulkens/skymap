import { memo, useMemo, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import { sampleCurve } from '../../../../../../src/utils/galaxy/structure/curves/nodes/sampleCurve';
import { curveOutline } from '../../utils/curveOutline';
import { KIND_COLOURS } from '../../data/kindColours.constant';
import TraceTurns from '../TraceTurns/TraceTurns';
import styles from './TraceCurveShape.module.css';
import { nearestAngle } from '../../../../../../src/utils/math/nearestAngle';

export type TraceCurveShapeProps = {
  readonly curve: GalaxyArmCurve;
  readonly parent: GalaxyArmCurve | undefined;
  readonly frame: PanelFrame;
  readonly number: number;
  readonly state: 'plain' | 'hover' | 'selected' | 'ghost';
  readonly band: boolean;
  readonly onHover: (curve: number | null) => void;
  readonly onPick: (curve: number, e: React.PointerEvent<SVGElement>) => void;
};

function TraceCurveShape(props: TraceCurveShapeProps): ReactNode {
  const { curve, parent, frame, state } = props;
  const { line, sure, doubt, band } = useMemo(
    () => curveOutline(sampleCurve(curve.nodes), frame),
    [curve, frame],
  );
  // Where a spur leaves its arm: the arm node nearest the spur's first.
  const link = useMemo(() => {
    if (!parent) return null;
    const first = curve.nodes[0]!;
    const x = first.radius * Math.cos(first.angle);
    const y = first.radius * Math.sin(first.angle);
    const at = sampleCurve(parent.nodes).reduce((best, n) =>
      Math.hypot(n.radius * Math.cos(n.angle) - x, n.radius * Math.sin(n.angle) - y) <
      Math.hypot(best.radius * Math.cos(best.angle) - x, best.radius * Math.sin(best.angle) - y)
        ? n
        : best,
    );
    return frame.toPanel(nearestAngle(at.angle, first.angle), at.radius);
  }, [curve, parent, frame]);
  if (state === 'ghost') {
    return (
      <TraceTurns wrap={frame.wrap}>
        <path
          d={line}
          fill="none"
          stroke="var(--structure-line)"
          opacity={0.55}
          strokeWidth={1}
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      </TraceTurns>
    );
  }
  const colour = KIND_COLOURS[curve.kind];
  const lit = state !== 'plain';
  const first = curve.nodes[0]!;
  const last = curve.nodes.at(-1)!;
  const [sx, sy] = frame.toPanel(first.angle, first.radius);
  const [ex, ey] = frame.toPanel(last.angle, last.radius);

  return (
    <TraceTurns wrap={frame.wrap}>
      <g
        data-curve={props.number}
        opacity={lit ? 1 : 0.45 + 0.55 * curve.significance}
        onPointerEnter={() => props.onHover(props.number)}
        onPointerLeave={() => props.onHover(null)}
        onPointerDown={(e) => props.onPick(props.number, e)}
      >
        {props.band && <path d={band} fill={colour} opacity={lit ? 0.3 : 0.14} stroke="none" />}
        <path
          d={line}
          fill="none"
          stroke="var(--structure-shade)"
          opacity={0.6}
          strokeWidth={lit ? 6 : 4}
          vectorEffect="non-scaling-stroke"
        />
        {/* Faint curves are dashed throughout, sure ones only where a point says unsure. */}
        {[sure, doubt].map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={state === 'selected' ? 'var(--structure-line)' : colour}
            strokeWidth={lit ? 3 : 1.8}
            strokeDasharray={i === 1 || curve.significance < 0.5 ? '7 5' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={line}
          fill="none"
          stroke="transparent"
          strokeWidth={10}
          vectorEffect="non-scaling-stroke"
        />
        {link && (
          <line
            x1={sx}
            y1={sy}
            x2={link[0]}
            y2={link[1]}
            stroke={colour}
            strokeWidth={1.5}
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {/* Start: ring. End: filled square. */}
        <circle
          className={styles.start}
          cx={sx}
          cy={sy}
          fill="var(--structure-shade)"
          stroke={colour}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        <g transform={`translate(${ex} ${ey})`}>
          <rect className={styles.end} fill={colour} />
          {/* Spurs crowd a galaxy's centre, so theirs shows only when pointed at. */}
          {(curve.kind !== 'spur' || lit) && (
            <text
              className={styles.number}
              fill="var(--structure-line)"
              stroke="var(--structure-shade)"
              paintOrder="stroke"
            >
              {props.number + 1}
            </text>
          )}
        </g>
      </g>
    </TraceTurns>
  );
}

export default memo(TraceCurveShape);
