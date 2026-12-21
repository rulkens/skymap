import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { SampledTrailDef } from './SampledTrailDef';

/** Additive screen-space trails for bodies on sampled tracks; uploads with `uploadTrailGeometry`, draws with `drawSampledTrails`. */
export type SampledTrailRenderer = Renderer<SampledTrailDef>;
