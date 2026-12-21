import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';

/** Free the segment buffer; the pick stamps nothing until the next upload. */
export const clearStellarStreamRibbons: JobFn<StellarStreamsRibbonPickDef, [], void> = ({
  resources,
}) => {
  clearDynamicBuffer(resources.segments);
  return Promise.resolve();
};
