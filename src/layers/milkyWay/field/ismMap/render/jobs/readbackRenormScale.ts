import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ismStaging } from '../../resident/utils/ismStaging';

/** One of the three GPU renorm scales (dust Larson, arm cloud, spur cloud) as a number, for the probe. The CPU never learns it in production. */
export const readbackRenormScale: JobFn<
  IsmMapDef,
  [which: 'dustRenorm' | 'armCloudRenorm' | 'spurCloudRenorm'],
  number
> = async (ism, which) => {
  const staging = ismStaging(ism, which);
  const scale = await readbackThroughStaging(
    ism.device,
    staging,
    (encoder) => encoder.copyBufferToBuffer(ism.resources[which], 0, staging, 0, 4),
    (mapped) => new Float32Array(mapped.slice(0))[0] as number,
  );
  return scale as number;
};
