import { GEN_RECORD_BYTES } from '../../../../../services/engine/galaxyGenerator/v1/genRecordBytes';

/** Slot-1 star record, mirroring generate.wesl's writer: pos@0, color@12, (size, brightness)@24. */
export const MILKY_WAY_CLOUD_STAR_INSTANCE_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: GEN_RECORD_BYTES,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 1, offset: 0, format: 'float32x3' },
    { shaderLocation: 2, offset: 12, format: 'float32x3' },
    { shaderLocation: 3, offset: 24, format: 'float32x2' },
  ],
};
