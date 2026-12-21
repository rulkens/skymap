import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { OrbitTrailDef } from './OrbitTrailDef';

/** Keplerian orbit trails as screen-space conic ribbons in the depthless HDR accumulation; draws with `drawOrbitTrails`. */
export type OrbitTrailRenderer = Renderer<OrbitTrailDef>;
