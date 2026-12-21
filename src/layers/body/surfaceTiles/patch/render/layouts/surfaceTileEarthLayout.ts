import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/bodies/surfaceTile/vertex.wesl?static';
import FRAGMENT from '../../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentEarth.wesl?static';

export const SURFACE_TILE_EARTH_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0, {
  // Height and horizon atlases are 32-bit float: not filterable, textureLoad only.
  heightAtlas: { sampleType: 'unfilterable-float' },
  horizonAtlas: { sampleType: 'unfilterable-float' },
});
