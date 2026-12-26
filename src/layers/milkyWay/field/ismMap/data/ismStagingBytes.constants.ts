import { ISM_MAP_RINGS } from './ismMapRings';
import { ISM_MAP_READBACK_BYTES_PER_ROW } from './ismMapReadbackBytesPerRow.constants';
import type { IsmStagingName } from '../@types/IsmStagingName';

const TEXTURE_BYTES = ISM_MAP_READBACK_BYTES_PER_ROW * ISM_MAP_RINGS;

/** Each staging buffer's size: a padded texture, one f32 a ring, or one f32 renorm scale. */
export const ISM_STAGING_BYTES: Readonly<Record<IsmStagingName, number>> = {
  map: TEXTURE_BYTES,
  orientation: TEXTURE_BYTES,
  ringMeans: ISM_MAP_RINGS * 4,
  dustRenorm: 4,
  armCloudRenorm: 4,
  spurCloudRenorm: 4,
};
