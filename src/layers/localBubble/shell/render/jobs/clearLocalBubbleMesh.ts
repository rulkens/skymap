import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { clearDynamicBuffer } from '../../../../../services/gpu/resources/clearDynamicBuffer';

/** Free the shell's buffers; nothing draws until the next upload. */
export const clearLocalBubbleMesh: JobFn<LocalBubbleDef, [], void> = ({ resources }) => {
  clearDynamicBuffer(resources.positions);
  clearDynamicBuffer(resources.normals);
  clearDynamicBuffer(resources.indices);
  return Promise.resolve();
};
