import type { GrowableBuffer } from '../../../../../@types/rendering/resources/GrowableBuffer';
import type { TrailGeometryUpload } from '../@types/TrailGeometryUpload';

/** The last upload into each renderer's track buffer, keyed on its growable buffer, which outlives each regrow. */
export const trailGeometryUploads = new WeakMap<GrowableBuffer, TrailGeometryUpload>();
