import type { ScratchColumns } from '../../../../../@types/rendering/resources/ScratchColumns';
import type { ORBIT_TRAIL_COLUMNS } from '../data/orbitTrailColumns.constants';

/** One column per `OrbitInstance` field, a trail per row; `writeOrbitTrailRecord` fills them, `writeVertices` packs them. */
export type OrbitTrailColumns = ScratchColumns<typeof ORBIT_TRAIL_COLUMNS>;
