import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import { decodeOrientationTexels } from '../../../host/utils/decodeOrientationTexels';
import type { GalaxyIsmMapGridRadius } from '../../@types/GalaxyIsmMapGridRadius';
import type { GalaxyIsmMapOrientation } from '../../@types/GalaxyIsmMapOrientation';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_READBACK_BYTES_PER_ROW } from '../../data/ismMapReadbackBytesPerRow.constants';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ismMapResident } from '../../resident/utils/ismMapResident';
import { ismStaging } from '../../resident/utils/ismStaging';
import { ismTexture } from '../../resident/utils/ismTexture';

/** The CPU copy of the orientation field (its double-angle vector), for the coherence report. Null when the field went off or `signal` aborted. */
export const readbackOrientation: JobFn<
  IsmMapDef,
  [grid: GalaxyIsmMapGridRadius, signal?: AbortSignal],
  GalaxyIsmMapOrientation | null
> = async (ism, grid, signal) => {
  if (!ismMapResident(ism)) return null;
  const data = await readbackThroughStaging(
    ism.device,
    ismStaging(ism, 'orientation'),
    (encoder) =>
      encoder.copyTextureToBuffer(
        { texture: ismTexture(ism, 'orientation') },
        {
          buffer: ismStaging(ism, 'orientation'),
          bytesPerRow: ISM_MAP_READBACK_BYTES_PER_ROW,
          rowsPerImage: ISM_MAP_RINGS,
        },
        [ISM_MAP_AZ, ISM_MAP_RINGS, 1],
      ),
    (mapped) =>
      decodeOrientationTexels(
        new Uint16Array(mapped),
        ISM_MAP_READBACK_BYTES_PER_ROW,
        ISM_MAP_AZ,
        ISM_MAP_RINGS,
      ),
    signal,
  );
  return data && { az: ISM_MAP_AZ, rings: ISM_MAP_RINGS, rMin: grid.rMin, rMax: grid.rMax, data };
};
