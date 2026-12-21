import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { SampledTrailDef } from '../@types/SampledTrailDef';
import type { TrailGeometryUpload } from '../@types/TrailGeometryUpload';

/**
 * What `uploadTrailGeometry` last put in the renderer's track buffer, or null before the first
 * commit. `uploadTrailGeometry` is the only writer of `uploaded`, so the shape is its own.
 */
export function uploadedTrailGeometry(
  renderer: Pick<Renderer<SampledTrailDef>, 'resources'>,
): TrailGeometryUpload | null {
  return renderer.resources.geometry.uploaded as TrailGeometryUpload | null;
}
