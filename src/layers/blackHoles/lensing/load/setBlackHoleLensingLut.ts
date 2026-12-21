import type { BlackHoleLensingRenderer } from '../@types/BlackHoleLensingRenderer';
import { LUT_SAMPLE_COUNT } from '../data/blackHoleLensingLut.constants';

/** Write the deflection texels into the lens renderer's (zeroed) LUT texture. */
export function setBlackHoleLensingLut(lens: BlackHoleLensingRenderer, texels: Float32Array): void {
  lens.device.queue.writeTexture(
    { texture: lens.resources.lutTexture },
    texels as GPUAllowSharedBufferSource,
    { bytesPerRow: LUT_SAMPLE_COUNT * Float32Array.BYTES_PER_ELEMENT },
    { width: LUT_SAMPLE_COUNT, height: 1 },
  );
}
