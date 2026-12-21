import { GEN_RECORD_BYTES } from '../../../../../services/engine/galaxyGenerator/v1/genRecordBytes';

/** Slot-1 dust record, mirroring generate.wesl's writer: pos@0, size@12, color@16, opacity@28. */
export const MILKY_WAY_CLOUD_DUST_INSTANCE_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: GEN_RECORD_BYTES,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 1, offset: 0, format: 'float32x3' },
    { shaderLocation: 2, offset: 12, format: 'float32' },
    { shaderLocation: 3, offset: 16, format: 'float32x3' },
    { shaderLocation: 4, offset: 28, format: 'float32' },
  ],
};
