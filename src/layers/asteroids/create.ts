/**
 * create — the Kepler solver, the dot renderer that reads its rows, then the slot; the demand loop
 * decides when it loads, and its commit uploads into the solver. `catalogReady` publishes when the slot
 * reaches ready (or is released), never inside commit, so a pending selection re-extracted on that pulse finds the rows.
 */
import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { AsteroidsFacts } from './@types/AsteroidsFacts';
import type { AsteroidsRuntime } from './@types/AsteroidsRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createAsteroidsSlot } from './catalog/load/asteroidsSlot';
import { createAsteroidKeplerSolver } from './kepler/render/asteroidKeplerSolver';
import { createAsteroidPointRenderer } from './points/render/asteroidPointRenderer';
import { createOrbitTrailRenderer } from '../../services/gpu/renderers/bodies/orbitTrailRenderer';
import AsteroidCatalogWorker from './catalog/load/parseAsteroidCatalog.worker?worker';

export async function create(deps: LayerCoreDeps<AsteroidsFacts>): Promise<AsteroidsRuntime> {
  const pickCode = deps.pickCode('asteroid');
  const orbitRendererPending = createOrbitTrailRenderer(
    deps.ctx.device,
    HDR_TARGET_FORMAT,
    deps.requestRender,
  );
  const solver = await createAsteroidKeplerSolver(deps.ctx.device);
  // The point renderer reads the solver's rows; the orbit renderer is independent, so it compiles beside it.
  const [renderer, orbitRenderer] = await Promise.all([
    createAsteroidPointRenderer({
      device: deps.ctx.device,
      targetFormat: HDR_TARGET_FORMAT,
      pickCode,
      solver,
    }),
    orbitRendererPending,
  ]);
  // After the compiles, so a rejected one leaves no slot (and its subscription) behind.
  const slot = createAsteroidsSlot(AsteroidCatalogWorker, solver);
  slot.subscribe((state) => {
    if (state.kind === 'ready') deps.publish({ catalogReady: true });
    else if (state.kind === 'idle') deps.publish({ catalogReady: false });
  });
  return {
    slot,
    solver,
    renderer,
    orbitRenderer,
    pickCode,
  };
}
