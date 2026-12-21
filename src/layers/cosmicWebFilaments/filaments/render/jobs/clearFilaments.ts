import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { FilamentDef } from '../../@types/FilamentDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';

/** Free the segment buffer; nothing draws until the next upload. */
export const clearFilaments: JobFn<FilamentDef, [], void> = ({ resources }) => {
  clearDynamicBuffer(resources.segments);
  return Promise.resolve();
};
