import type { BufferSlot } from '../../../../../@types/rendering/resources/BufferSlot';
import type { TrailGeometryUpload } from '../@types/TrailGeometryUpload';

/** The last upload into each renderer's track buffer, keyed on its growable buffer, which outlives each regrow. */
export const trailGeometryUploads = new WeakMap<BufferSlot, TrailGeometryUpload>();
