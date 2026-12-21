import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SampledDepthBinding } from '../../../../../@types/rendering/SampledDepthBinding';
import type { OrbitTrailImpostorDef } from './OrbitTrailImpostorDef';
import type { OccluderSpheres } from '../../../../../@types/rendering/OccluderSpheres';
import type { OrbitTrailColumns } from './OrbitTrailColumns';

/** One batch of orbit records, as the first `count` rows of `columns`, plus the frame's occlusion inputs. */
export type OrbitTrailDrawArgs = {
  readonly columns: OrbitTrailColumns;
  readonly count: number;
  /** The viewport the vertex stage divides by; the occluder uniform reads the same value. */
  readonly viewportPx: Readonly<Vec2>;
  readonly occluders: OccluderSpheres;
  readonly depth: SampledDepthBinding;
  /** The debug overlay; present only while the overlay is on. */
  readonly impostor?: Ready<OrbitTrailImpostorDef>;
};
