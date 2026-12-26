import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { FilamentDef } from '../../@types/FilamentDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Free the segment buffer; nothing draws until the next upload. */
export const clearFilaments: JobFn<FilamentDef, [], void> = ({ resources }) => {
  clearBuffer(resources.segments);
  return Promise.resolve();
};
