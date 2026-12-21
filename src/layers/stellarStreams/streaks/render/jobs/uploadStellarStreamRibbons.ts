import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamMeta } from '../../../catalog/@types/StellarStreamMeta';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { setDynamicBuffer } from '../../../../../services/gpu/resources/setDynamicBuffer';
import { stellarStreamRibbons } from '../../utils/stellarStreamRibbons';

/** Build the ribbon segments from the meta's centrelines into the segment buffer. */
export const uploadStellarStreamRibbons: JobFn<
  StellarStreamsRibbonPickDef,
  [meta: readonly StellarStreamMeta[]],
  void
> = ({ device, resources }, meta) => {
  setDynamicBuffer(device, resources.segments, new Uint8Array(stellarStreamRibbons(meta).records));
  return Promise.resolve();
};
