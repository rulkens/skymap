import type { OrbitTrailImpostorRenderer } from '../../gpu/renderers/bodies/@types/OrbitTrailImpostorRenderer';
import type { PassState } from '../../../@types/engine/frame/PassState';

/**
 * The renderers an orbit-trail row adds to its `drawRenderers` for the debug overlay: the impostor
 * while `debug.overlays['orbit-trail-impostor']` is on, nothing otherwise, so the executor
 * compiles its pipeline only then.
 */
export function orbitImpostorRenderers(
  state: PassState,
  impostor: OrbitTrailImpostorRenderer | null,
): { impostor?: OrbitTrailImpostorRenderer } {
  return state.settings.debug.overlays['orbit-trail-impostor'] && impostor !== null
    ? { impostor }
    : {};
}
