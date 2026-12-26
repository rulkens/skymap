import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { OrbitTrailImpostorRenderer } from '../../../services/gpu/renderers/bodies/@types/OrbitTrailImpostorRenderer';
import type { OrbitTrailRenderer } from '../../../services/gpu/renderers/bodies/@types/OrbitTrailRenderer';
import type { LoadedAsteroids } from '../catalog/@types/LoadedAsteroids';
import type { AsteroidKeplerSolver } from '../kepler/@types/AsteroidKeplerSolver';
import type { AsteroidPickRenderer } from '../points/@types/AsteroidPickRenderer';
import type { AsteroidPointRenderer } from '../points/@types/AsteroidPointRenderer';

/**
 * The asteroids Layer's runtime: the catalog's slot (names included), the Kepler solver the catalog
 * commits into, the dot renderer that reads the solver's rows, and the orbit-ring renderer (its own
 * instance, not core's).
 */
export type AsteroidsRuntime = {
  readonly slot: AssetSlot<LoadedAsteroids, void>;
  readonly solver: AsteroidKeplerSolver;
  readonly renderer: AsteroidPointRenderer;
  readonly pickRenderer: AsteroidPickRenderer;
  readonly orbitRenderer: OrbitTrailRenderer;
  /** The `orbit-trail-impostor` debug overlay, declared by the orbits pass only while it is on. */
  readonly orbitImpostor: OrbitTrailImpostorRenderer;
  /** The Layer's pick code; the dot stamp and the selection row both pack it. */
  readonly pickCode: number;
};
