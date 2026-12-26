import { createBufferResource } from '../../../../../services/gpu/resources/createBufferResource';
import { readbackBuffer } from '../../../../../services/gpu/resources/readbackBuffer';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import { FIELD_COMPONENT_FLOATS } from '../../header/utils/packFieldUniforms';

/** Probe only: copies component records as the buffer stands now, dispatching nothing. The live `place:*` rows' output, which a re-dispatching readback cannot see. */
export const peekFieldRecords: JobFn<
  GalaxyFieldDef,
  [which: 'field' | 'hii', offset: number, count: number],
  Float32Array
> = async (field, which, offset, count) => {
  if (count <= 0) return new Float32Array(0);
  const { device, resources } = field;
  const source = ensureBufferBytes(
    device,
    which === 'field' ? resources.fieldComps : resources.hiiComps,
    0,
  );
  const byteSize = count * FIELD_COMPONENT_FLOATS * 4;
  const staging = createBufferResource(device, readbackBuffer(byteSize), 'galaxyField.peekRecords');
  try {
    const encoder = device.createCommandEncoder({ label: 'galaxy:peekRecords' });
    encoder.copyBufferToBuffer(source, offset * FIELD_COMPONENT_FLOATS * 4, staging, 0, byteSize);
    device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    return new Float32Array(staging.getMappedRange().slice(0));
  } finally {
    staging.destroy();
  }
};
