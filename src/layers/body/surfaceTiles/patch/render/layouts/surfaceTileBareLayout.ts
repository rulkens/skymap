import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { SURFACE_TILE_BARE_BINDINGS } from '../../data/surfaceTileBareBindings.constants';
import { surfaceTileLayoutEntries } from '../../utils/surfaceTileLayoutEntries';

export const SURFACE_TILE_BARE_LAYOUT = bindGroupLayoutSpec(
  'surface-tile-bgl[]',
  surfaceTileLayoutEntries(SURFACE_TILE_BARE_BINDINGS),
);
