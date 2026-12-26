import { GENERATE_STARS_PIPELINE } from '../../../../../services/engine/galaxyGenerator/v1/generationPipelines';

/** The star generation compute pipeline: the galaxy tool's spec itself, so the two cannot drift (equal specs share one compile). */
export const MILKY_WAY_GENERATE_STARS_PIPELINE = GENERATE_STARS_PIPELINE;
