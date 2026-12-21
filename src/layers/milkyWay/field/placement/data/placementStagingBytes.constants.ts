import { MAX_PARTICLE_COUNT } from '../../dust/utils/dustParticleCloud';
import { ARM_CLOUD_MAX_COUNT } from '../../armClouds/data/armCloudMaxCount';
import { SPUR_CLOUD_MAX_COUNT } from '../../armClouds/data/spurCloudMaxCount';
import { FIELD_COMPONENT_FLOATS } from '../../header/utils/packFieldUniforms';
import { DIG_MAX_COUNT } from '../../starFormation/data/digVeilBudget';
import type { PlacementStagingName } from '../@types/PlacementStagingName';

const RECORD_BYTES = FIELD_COMPONENT_FLOATS * 4;

/** Each staging buffer sized for its tier's admission ceiling. */
export const PLACEMENT_STAGING_BYTES: Readonly<Record<PlacementStagingName, number>> = {
  dust: MAX_PARTICLE_COUNT * RECORD_BYTES,
  dustMass: MAX_PARTICLE_COUNT * 4,
  armCloud: ARM_CLOUD_MAX_COUNT * RECORD_BYTES,
  armCloudFlux: ARM_CLOUD_MAX_COUNT * 4,
  spurCloud: SPUR_CLOUD_MAX_COUNT * RECORD_BYTES,
  spurCloudFlux: SPUR_CLOUD_MAX_COUNT * 4,
  digVeil: DIG_MAX_COUNT * RECORD_BYTES,
};
