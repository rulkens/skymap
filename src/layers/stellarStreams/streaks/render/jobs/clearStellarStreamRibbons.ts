import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Free the segment buffer; the pick stamps nothing until the next upload. */
export const clearStellarStreamRibbons: JobFn<StellarStreamsRibbonPickDef, [], void> = ({
  resources,
}) => {
  clearBuffer(resources.segments);
  return Promise.resolve();
};
