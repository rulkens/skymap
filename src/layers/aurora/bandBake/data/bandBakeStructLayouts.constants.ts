import DISTANCE from '../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';
import DYE_REACH from '../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';
import FINE_FLUID from '../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';
import FLOW from '../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';
import PRESSURE from '../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';
import STROKES from '../../../../services/gpu/shaders/aurora/bandBake/vertexFootprint.wesl?static';

/** The uniform structs the bake writes, laid out by the shaders that bind them. */
export const FLOW_LAYOUT = FLOW.structs.Flow.uniform;
export const LEVEL_LAYOUT = PRESSURE.structs.Level.uniform;
export const GRID_LAYOUT = DISTANCE.structs.Grid.uniform;
export const FINE_LAYOUT = FINE_FLUID.structs.Fine.uniform;
export const KEPT_LAYOUT = FINE_FLUID.structs.Kept.uniform;
export const REACH_LAYOUT = DYE_REACH.structs.Reach.uniform;
export const FLOOD_LAYOUT = DYE_REACH.structs.Flood.uniform;
export const RASTER_LAYOUT = STROKES.structs.Raster.uniform;
