import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { FilamentCloud } from '../../../@types/FilamentCloud';
import type { FilamentDef } from '../../@types/FilamentDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';
import { buildSegmentInstances } from '../../utils/buildSegmentInstances';

/** Size the segment buffer from the cloud's strips; a cloud with no segments leaves it empty. */
export const uploadFilaments: JobFn<FilamentDef, [cloud: FilamentCloud], void> = (
  { device, resources },
  cloud,
) => {
  const { data, segmentCount } = buildSegmentInstances(cloud);
  if (segmentCount === 0) clearBuffer(resources.segments);
  else setBufferData(device, resources.segments, data);
  return Promise.resolve();
};
