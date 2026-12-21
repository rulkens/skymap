import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { FilamentCloud } from '../../../@types/FilamentCloud';
import type { FilamentDef } from '../../@types/FilamentDef';
import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';
import { replaceBuffer } from '../../../../../services/gpu/resources/replaceBuffer';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { buildSegmentInstances } from '../../utils/buildSegmentInstances';
import { FILAMENT_VERTEX_LAYOUT } from '../layouts/filamentVertexLayout';

/** Size the segment buffer from the cloud's strips; a cloud with no segments leaves it empty. */
export const uploadFilaments: JobFn<FilamentDef, [cloud: FilamentCloud], void> = (
  { device, resources },
  cloud,
) => {
  const { segmentCount, ...columns } = buildSegmentInstances(cloud);
  if (segmentCount === 0) {
    clearBuffer(resources.segments);
  } else {
    // Exactly sized: `drawFilaments` reads the segment count back from the buffer's size.
    const layout = FILAMENT_VERTEX_LAYOUT[1];
    const buffer = replaceBuffer(device, resources.segments, segmentCount * layout.arrayStride);
    writeVertices(device, buffer, layout, columns, segmentCount);
  }
  return Promise.resolve();
};
