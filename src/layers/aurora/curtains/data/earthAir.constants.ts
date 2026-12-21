import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { ATMOSPHERE_PARAMS } from '../../../body/atmosphere/data/atmosphereParams';

/** The same air the sky is drawn with; Earth always has a row. */
export const EARTH_AIR = ATMOSPHERE_PARAMS[SCENE_EARTH.id]!;
