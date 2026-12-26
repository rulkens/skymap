import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { SatellitePickDef } from './SatellitePickDef';

/** The dots as pick ids into the overlay pick target; draws with `drawSatellitePick`. */
export type SatellitePickRenderer = Renderer<SatellitePickDef>;
