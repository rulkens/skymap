import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import type { GalaxyIsmMap } from '../../../../../../@types/galaxy/GalaxyIsmMap';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import { decodeIsmMapTexels } from '../../../host/utils/decodeIsmMapTexels';
import type { GalaxyIsmMapGridRadius } from '../../@types/GalaxyIsmMapGridRadius';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_READBACK_BYTES_PER_ROW } from '../../data/ismMapReadbackBytesPerRow.constants';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ismMapResident } from '../../resident/utils/ismMapResident';
import { ismStaging } from '../../resident/utils/ismStaging';
import { ismTexture } from '../../resident/utils/ismTexture';

/**
 * The CPU copy of the packed map, labelled with the grid it was baked for. Null when the field
 * went off or `signal` aborted: a late copy never lands on a map that moved on.
 */
export const readbackIsmMap: JobFn<
  IsmMapDef,
  [grid: GalaxyIsmMapGridRadius, signal?: AbortSignal],
  GalaxyIsmMap | null
> = async (ism, grid, signal) => {
  if (!ismMapResident(ism)) return null;
  const data = await readbackThroughStaging(
    ism.device,
    ismStaging(ism, 'map'),
    (encoder) =>
      encoder.copyTextureToBuffer(
        { texture: ismTexture(ism, 'map') },
        {
          buffer: ismStaging(ism, 'map'),
          bytesPerRow: ISM_MAP_READBACK_BYTES_PER_ROW,
          rowsPerImage: ISM_MAP_RINGS,
        },
        [ISM_MAP_AZ, ISM_MAP_RINGS, 1],
      ),
    (mapped) =>
      decodeIsmMapTexels(
        new Uint16Array(mapped),
        ISM_MAP_READBACK_BYTES_PER_ROW,
        ISM_MAP_AZ,
        ISM_MAP_RINGS,
      ),
    signal,
  );
  return data && { az: ISM_MAP_AZ, rings: ISM_MAP_RINGS, rMin: grid.rMin, rMax: grid.rMax, data };
};
