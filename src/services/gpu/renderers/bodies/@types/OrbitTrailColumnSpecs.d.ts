import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { OrbitTrailColumns } from './OrbitTrailColumns';

/** The scratch specs of one capacity of orbit-trail columns. */
export type OrbitTrailColumnSpecs = { readonly [K in keyof OrbitTrailColumns]: FloatScratchSpec };
