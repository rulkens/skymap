import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';

/** Free the instance buffer; nothing draws until the next upload. */
export const clearConstellations: JobFn<ConstellationDef, [], void> = ({ resources }) => {
  clearDynamicBuffer(resources.instances);
  return Promise.resolve();
};
