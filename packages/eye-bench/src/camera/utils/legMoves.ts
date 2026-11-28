import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import { sameView } from '../arms/utils/sameView';
import { bodyFixedOf } from './bodyFixedOf';

/** Whether a leg changes the picture; one that does not (the 1 mrad the elevation ceiling leaves
 * at the zenith) would only spend the focus move's time standing still. */
export function legMoves(leg: FlightLeg): boolean {
  return leg.arm === 'body'
    ? !sameView(
        bodyFixedOf({ arm: 'body', pose: leg.from }),
        bodyFixedOf({ arm: 'body', pose: leg.to }),
      )
    : !sameView(
        bodyFixedOf({ arm: 'site', pose: leg.from }),
        bodyFixedOf({ arm: 'site', pose: leg.to }),
      );
}
