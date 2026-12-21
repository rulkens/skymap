/**
 * create — the Kepler solver, the dot renderer that reads its rows, the orbit renderer, then the slot; the demand loop
 * decides when it loads, and its commit uploads into the solver. `catalogReady` publishes when the slot
 * reaches ready (or is released), never inside commit, so a pending selection re-extracted on that pulse finds the rows.
 */
import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { AsteroidsFacts } from './@types/AsteroidsFacts';
import type { AsteroidsRuntime } from './@types/AsteroidsRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createAsteroidsSlot } from './catalog/load/asteroidsSlot';
import { createAsteroidKeplerSolver } from './kepler/render/asteroidKeplerSolver';
import { createAsteroidPickRenderer } from './points/render/asteroidPickRenderer';
import { createAsteroidPointRenderer } from './points/render/asteroidPointRenderer';
import { createOrbitTrailImpostorRenderer } from '../../services/gpu/renderers/bodies/render/orbitTrailImpostorRenderer';
import { createOrbitTrailRenderer } from '../../services/gpu/renderers/bodies/render/orbitTrailRenderer';
import AsteroidCatalogWorker from './catalog/load/parseAsteroidCatalog.worker?worker';

export async function create(deps: LayerCoreDeps<AsteroidsFacts>): Promise<AsteroidsRuntime> {
  const pickCode = deps.pickCode('asteroid');
  const solver = createAsteroidKeplerSolver(deps.ctx.device);
  const renderer = createAsteroidPointRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const pickRenderer = createAsteroidPickRenderer(deps.ctx.device);
  const orbitRenderer = createOrbitTrailRenderer(deps.ctx.device, HDR_TARGET_FORMAT);
  const orbitImpostor = createOrbitTrailImpostorRenderer(deps.ctx.device, HDR_TARGET_FORMAT);
  const slot = createAsteroidsSlot(AsteroidCatalogWorker, solver);
  slot.subscribe((state) => {
    if (state.kind === 'ready') deps.publish({ catalogReady: true });
    else if (state.kind === 'idle') deps.publish({ catalogReady: false });
  });
  return {
    slot,
    solver,
    renderer,
    pickRenderer,
    orbitRenderer,
    orbitImpostor,
    pickCode,
  };
}
