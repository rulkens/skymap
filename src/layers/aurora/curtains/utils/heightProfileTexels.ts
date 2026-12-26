import { floatToF16 } from '../../../../utils/math/floatToF16';
import { DEPOSITION_PROFILE } from '../data/depositionProfile.constants';

/** The two height profiles as rg16float texels: r the green and fringe deposition, g the red line's. */
export function heightProfileTexels(): Uint16Array<ArrayBuffer> {
  return Uint16Array.from({ length: DEPOSITION_PROFILE.values.length * 2 }, (_, index) =>
    floatToF16((index % 2 === 0 ? DEPOSITION_PROFILE.values : DEPOSITION_PROFILE.red)[index >> 1]!),
  );
}
