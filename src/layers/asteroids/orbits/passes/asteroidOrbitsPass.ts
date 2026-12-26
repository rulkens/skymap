import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { AsteroidsRuntime } from '../../@types/AsteroidsRuntime';
import type { OrbitTrail } from '../../../../@types/rendering/orbitTrailRenderer/OrbitTrail';
import type { OrbitTrailImpostorRenderer } from '../../../../services/gpu/renderers/bodies/@types/OrbitTrailImpostorRenderer';
import type { OrbitTrailRenderer } from '../../../../services/gpu/renderers/bodies/@types/OrbitTrailRenderer';
import { passDef } from '../../../../services/engine/frame/passDef';
import { drawOrbitConics } from '../../../../services/engine/frame/drawOrbitConics';
import { orbitImpostorRenderers } from '../../../../services/engine/frame/orbitImpostorRenderers';
import { orbitTrailView } from '../../../../services/engine/frame/orbitTrailView';
import { RENDER_ORIGIN_MPC } from '../../../../data/renderOrigin';
import { asteroidClassOf } from '../../catalog/utils/asteroidClassOf';
import { asteroidWindowFade } from '../../kepler/utils/asteroidWindowFade';
import { selectedAsteroidRows } from '../../selection/utils/selectedAsteroidRows';
import { asteroidOrbitTrail } from '../utils/asteroidOrbitTrail';

/**
 * the focused and selected asteroids' orbits as the same fading trail the
 * planets get, drawn by the Layer's OWN `OrbitTrailRenderer`: core's rewrites its instance buffer on
 * every `draw`, so a second draw in a frame would overwrite the planets' records before submit.
 * Alpha is the class fade times `asteroidWindowFade`. NEAR0, under the trails' occlusion; no pick.
 */
export function asteroidOrbitsPass(runtime: AsteroidsRuntime): ContentPass<'asteroids'> {
  return passDef<
    'asteroids',
    { orbits: OrbitTrailRenderer; impostor?: OrbitTrailImpostorRenderer }
  >({
    name: 'asteroid-orbits',
    fade: 'asteroids',

    drawRenderers: (state) => ({
      orbits: runtime.orbitRenderer,
      ...orbitImpostorRenderers(state, runtime.orbitImpostor),
    }),

    enabled({ ctx, state }) {
      const catalog = runtime.slot.current()?.catalog;
      if (catalog === undefined || asteroidWindowFade(ctx.snapshot.simDays) === 0) return false;
      return selectedAsteroidRows(state.selection, catalog).length > 0;
    },

    draw({ pass, view, sampledDepth, ctx, state, renderers: { orbits, impostor }, fade }) {
      const catalog = runtime.slot.current()!.catalog;
      const { simDays } = ctx.snapshot;
      const windowFade = asteroidWindowFade(simDays);
      const trails: OrbitTrail[] = [];
      for (const k of selectedAsteroidRows(state.selection, catalog)) {
        const cls = asteroidClassOf(catalog, k);
        const classFade = fade[cls];
        if (classFade === 0) continue;
        trails.push(
          asteroidOrbitTrail(
            catalog,
            k,
            simDays,
            RENDER_ORIGIN_MPC,
            state.settings.asteroidTuning.perClass[cls].color,
            classFade * windowFade,
          ),
        );
      }
      drawOrbitConics(
        pass,
        orbits,
        trails,
        orbitTrailView(view, sampledDepth, ctx, state),
        impostor,
      );
    },
  });
}
