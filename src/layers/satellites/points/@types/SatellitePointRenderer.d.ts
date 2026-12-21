import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { SatellitePointDef } from './SatellitePointDef';

/** One additive dot per satellite; the vertex stage extrapolates the last sweep, so frames between sweeps cost no CPU work. */
export type SatellitePointRenderer = Renderer<SatellitePointDef>;
