import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Free the particle buffer; nothing draws until the next upload. */
export const clearStellarStreams: JobFn<StellarStreamsDef, [], void> = ({ resources }) => {
  clearBuffer(resources.particles);
  return Promise.resolve();
};
