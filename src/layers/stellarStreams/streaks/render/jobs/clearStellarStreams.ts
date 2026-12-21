import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';

/** Free the particle buffer; nothing draws until the next upload. */
export const clearStellarStreams: JobFn<StellarStreamsDef, [], void> = ({ resources }) => {
  clearDynamicBuffer(resources.particles);
  return Promise.resolve();
};
