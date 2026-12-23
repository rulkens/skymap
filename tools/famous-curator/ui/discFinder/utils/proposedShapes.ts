import type { GalaxyDiscFinding } from '../../../../galaxy-renderer/@types/matcher/GalaxyDiscFinding';
import { UNTURNED } from '../../../../galaxy-renderer/src/matcher/discFinder/discFinder.constants';
import type { ProposedShape } from '../../../@types/discFinder/ProposedShape';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import { BAR_PROPOSAL_MIN } from '../discFinder.constants';
import { ellipseBetweenDiscs } from './ellipseBetweenDiscs';

/** What the finding proposes, in the disc plane of a view showing `disc` under `alignment`. */
export function proposedShapes(
  finding: GalaxyDiscFinding,
  disc: DiscGeometry = finding.disc,
  alignment: DiscAlignment = UNTURNED,
): ProposedShape[] {
  const { bar, barConfidence } = finding;
  const found = [
    { which: 'disc' as const, ellipse: { x: 0, y: 0, a: 1, b: 1, angle: 0 } },
    bar && barConfidence >= BAR_PROPOSAL_MIN && { which: 'bar' as const, ellipse: bar },
  ];
  return found
    .filter((shape) => !!shape)
    .map(({ which, ellipse }) => ({
      which,
      ellipse: ellipseBetweenDiscs(ellipse, finding.disc, disc, alignment),
    }));
}
