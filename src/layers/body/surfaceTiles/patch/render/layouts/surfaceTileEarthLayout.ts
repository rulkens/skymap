import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { SURFACE_TILE_EARTH_BINDINGS } from '../../data/surfaceTileEarthBindings.constants';
import { surfaceTileLayoutEntries } from '../../utils/surfaceTileLayoutEntries';

export const SURFACE_TILE_EARTH_LAYOUT = bindGroupLayoutSpec(
  'surface-tile-bgl[cloudShadows+materialMap+nightLights]',
  surfaceTileLayoutEntries(SURFACE_TILE_EARTH_BINDINGS),
);
