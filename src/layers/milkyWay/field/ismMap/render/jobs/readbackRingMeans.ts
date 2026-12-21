import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ismStaging } from '../../resident/utils/ismStaging';

/** The GPU per-ring dust means, for the probe's CPU-versus-GPU check. No production reader. */
export const readbackRingMeans: JobFn<IsmMapDef, [], Float32Array> = async (ism) => {
  const staging = ismStaging(ism, 'ringMeans');
  const means = await readbackThroughStaging(
    ism.device,
    staging,
    (encoder) =>
      encoder.copyBufferToBuffer(ism.resources.ringMeans, 0, staging, 0, ISM_MAP_RINGS * 4),
    (mapped) => new Float32Array(mapped.slice(0)),
  );
  return means as Float32Array;
};
