import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';

/** The renderer's cut plane from the Cut rows: the position counts from the eye centre along the
 * axis, and the half past it is removed (the half before it when flipped); all zero when off. */
export function cutPlaneOf(values: ParamValues): NonNullable<EyeDrawFlags['clipPlane']> {
  const axis = ['x', 'y', 'z'].indexOf(values.cutAxis as string);
  if (axis < 0) return [0, 0, 0, 0];
  const sign = values.cutFlip === true ? -1 : 1;
  const normal = [0, 1, 2].map((other) => (other === axis ? sign : 0));
  const offset = sign * (EYE_CENTRE_MM[axis]! + (values.cutMm as number));
  return [normal[0]!, normal[1]!, normal[2]!, offset];
}
