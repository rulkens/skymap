import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';

/** Free the shell's buffers; nothing draws until the next upload. */
export const clearLocalBubbleMesh: JobFn<LocalBubbleDef, [], void> = ({ resources }) => {
  clearBuffer(resources.positions);
  clearBuffer(resources.normals);
  clearBuffer(resources.indices);
  return Promise.resolve();
};
