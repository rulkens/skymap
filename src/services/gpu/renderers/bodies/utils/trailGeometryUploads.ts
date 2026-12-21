import type { TrailGeometryUpload } from '../@types/TrailGeometryUpload';

/** The last upload into each renderer's track buffer, keyed on that buffer. */
export const trailGeometryUploads = new WeakMap<GPUBuffer, TrailGeometryUpload>();
