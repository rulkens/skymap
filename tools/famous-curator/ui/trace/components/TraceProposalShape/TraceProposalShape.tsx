import type { ReactNode } from 'react';
import type { ProposedShape } from '../../../../@types/discFinder/ProposedShape';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import { ellipsePoint } from '../../utils/ellipsePoint';
import styles from './TraceProposalShape.module.css';

export type TraceProposalShapeProps = ProposedShape & {
  readonly frame: PanelFrame;
  readonly px: number;
};

/** A found shape not yet accepted: dashed, named, and not draggable. */
function TraceProposalShape({ which, ellipse, frame, px }: TraceProposalShapeProps): ReactNode {
  let near = Math.atan2(ellipse.y, ellipse.x);
  const points = Array.from({ length: 97 }, (_, i) => {
    const p = ellipsePoint(ellipse, i / 96, near);
    near = p.angle;
    return frame.toPanel(p.angle, p.radius);
  });
  const top = points.reduce((a, b) => (b[1] < a[1] ? b : a));
  return (
    <g className={styles.root}>
      <path d={`M${points.join('L')}`} />
      <text x={top[0]} y={top[1] - 4 * px} fontSize={12 * px}>
        proposed {which}
      </text>
    </g>
  );
}

export default TraceProposalShape;
