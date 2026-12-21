import type { CompositeBlend } from '../../../@types/rendering/CompositeBlend';
import type { CompositorRenderer } from '../../../@types/rendering/CompositorRenderer';
import type { ToneMap } from '../../../@types/rendering/ToneMap';
import type { EngineGpuHandles } from '../../../@types/engine/handles/EngineGpuHandles';

/**
 * The compositor variant that draws a step: the tone map into the swap chain (with its film
 * look when the tone carries one), else OVER the HDR buffer, else the dome face copy into HDR.
 * Each variant baked its destination format at creation; a step the frame program adds with
 * another destination needs a variant in `GPU_HANDLE_ROWS`. Null before boot.
 */
export function compositorFor(
  gpu: EngineGpuHandles,
  blend: CompositeBlend,
  tone: ToneMap | null,
): CompositorRenderer | null {
  if (tone !== null) return tone.film === null ? gpu.compositorTonemap : gpu.compositorFilm;
  return blend === 'over' ? gpu.compositorOver : gpu.compositorCopy;
}
