import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { ATMOSPHERE_PARAMS } from '../../../body/atmosphere/data/atmosphereParams';

/**
 * Earth's own scattering row, so the aurora dims toward the horizon by the same air the sky is
 * drawn with. Earth always has one.
 */
export const EARTH_AIR = ATMOSPHERE_PARAMS[SCENE_EARTH.id]!;
