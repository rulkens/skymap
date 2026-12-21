import type { SchwarzschildDeflectionLut } from '../@types/SchwarzschildDeflectionLut';
import { CAPTURE_SENTINEL_RAD } from '../data/blackHoleLensingLut.constants';

/**
 * Upload `lut` into its N×1 `r32float` texture. LANDMINE: captured samples are IEEE `Infinity`,
 * which a fast-math compiler need not preserve, so they upload as `CAPTURE_SENTINEL_RAD` and
 * the fragment threshold-tests instead. The texture is 2d, not 1d: `textureSampleLevel` has no
 * 1D overload and WebKit rejects the `texture_1d` Chrome accepts.
 */
export function writeBlackHoleLensingLut(
  device: GPUDevice,
  texture: GPUTexture,
  lut: SchwarzschildDeflectionLut,
): void {
  const uploadable = Float32Array.from(lut.samples, (s) =>
    Number.isFinite(s) ? s : CAPTURE_SENTINEL_RAD,
  );
  // writeTexture is exempt from copyBufferToTexture's 256-byte bytesPerRow alignment.
  device.queue.writeTexture(
    { texture },
    uploadable,
    { bytesPerRow: uploadable.length * 4 },
    { width: uploadable.length, height: 1 },
  );
}
