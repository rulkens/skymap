import type { ReactNode } from 'react';
import type { GalaxyDiscFinding } from '../../../../@types/discFinder/GalaxyDiscFinding';
import { UNTURNED } from '../../../../discFinder/discFinder.constants';
import { discToPhoto } from '../../../trace/utils/discToPhoto';
import { ellipsePoint } from '../../../trace/utils/ellipsePoint';
import { proposedShapes } from '../../utils/proposedShapes';
import styles from './DiscProposalOverlay.module.css';

export type DiscProposalOverlayProps = {
  readonly finding: GalaxyDiscFinding;
  readonly source: { width: number; height: number };
};

/** The proposal over the crop view's photo, in source pixels. */
function DiscProposalOverlay({ finding, source }: DiscProposalOverlayProps): ReactNode {
  return (
    <svg className={styles.root} viewBox={`0 0 ${source.width} ${source.height}`}>
      {proposedShapes(finding).map(({ which, ellipse }) => {
        const points = Array.from({ length: 97 }, (_, i) => {
          const { angle, radius } = ellipsePoint(ellipse, i / 96);
          return discToPhoto(
            finding.disc,
            UNTURNED,
            radius * Math.cos(angle),
            radius * Math.sin(angle),
          );
        });
        const top = points.reduce((a, b) => (b[1] < a[1] ? b : a));
        return (
          <g key={which}>
            <path d={`M${points.join('L')}`} />
            <text x={top[0]} y={top[1]} fontSize={source.width / 45}>
              proposed {which}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default DiscProposalOverlay;
