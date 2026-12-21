import { GENERATE_DUST_PIPELINE } from '../../../../../services/engine/galaxyGenerator/v1/generationPipelines';

/** The dust generation compute pipeline: the galaxy tool's spec itself, so the two cannot drift (equal specs share one compile). */
export const MILKY_WAY_GENERATE_DUST_PIPELINE = GENERATE_DUST_PIPELINE;
