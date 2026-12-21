import type { EngineGpuHandles } from '../../../@types/engine/handles/EngineGpuHandles';
import type { FilmSettings } from '../../../@types/settings/FilmSettings';
import type { ReadyBloom } from '../../../@types/rendering/ReadyBloom';
import { filmStreakOn } from '../../../utils/film/filmStreakOn';
import { filmVeilOn } from '../../../utils/film/filmVeilOn';
import { ready } from '../../gpu/ready';
import { LOADING } from '../../gpu/readyRecord';
import { rendererFailed } from '../../gpu/rendererFailed';

/**
 * The bloom renderers this frame draws, or `LOADING` while any it needs still compiles, or
 * null before the pyramid exists. The film renderer is asked for only while the look turns the
 * streak or the veil on, so a look without them compiles none of its pipelines.
 */
export function readyBloom(
  device: GPUDevice,
  gpu: EngineGpuHandles,
  film: FilmSettings,
): ReadyBloom | typeof LOADING | null {
  if (gpu.bloomPyramid === null) return null;
  const bloom = ready(device, gpu.bloomPyramid);
  const wantsFilm = filmStreakOn(film) || filmVeilOn(film);
  const filmBloom = wantsFilm && gpu.bloomFilm !== null ? ready(device, gpu.bloomFilm) : null;
  if (rendererFailed(device, gpu.bloomPyramid)) return null;
  if (wantsFilm && gpu.bloomFilm !== null && rendererFailed(device, gpu.bloomFilm)) return null;
  if (bloom === null || (wantsFilm && filmBloom === null)) return LOADING;
  return { bloom, film: filmBloom };
}
