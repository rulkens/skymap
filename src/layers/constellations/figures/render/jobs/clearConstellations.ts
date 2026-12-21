import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { ConstellationDef } from '../../@types/ConstellationDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Free the instance buffer; nothing draws until the next upload. */
export const clearConstellations: JobFn<ConstellationDef, [], void> = ({ resources }) => {
  clearBuffer(resources.instances);
  return Promise.resolve();
};
