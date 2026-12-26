import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { BlackHoleLensingDef } from '../../@types/BlackHoleLensingDef';
import { LUT_SAMPLE_COUNT } from '../../data/blackHoleLensingLut.constants';

/** Write the deflection texels into the lens renderer's (zeroed) LUT texture. */
export const uploadBlackHoleLensingLut: JobFn<BlackHoleLensingDef, [texels: Float32Array], void> = (
  { device, resources },
  texels,
) => {
  device.queue.writeTexture(
    { texture: resources.lutTexture },
    texels as GPUAllowSharedBufferSource,
    { bytesPerRow: LUT_SAMPLE_COUNT * Float32Array.BYTES_PER_ELEMENT },
    { width: LUT_SAMPLE_COUNT, height: 1 },
  );
  return Promise.resolve();
};
