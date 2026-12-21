import type { OctreeDrawStream } from '../@types/OctreeDrawStream';
import type { StarCatalogRenderer } from '../../survey/@types/StarCatalogRenderer';

/** The two stream uniforms by stream. */
export function starCutStreams(
  star: Pick<StarCatalogRenderer, 'resources'>,
): Readonly<Record<OctreeDrawStream, GPUBuffer>> {
  return { leaf: star.resources.leafStream, aggregate: star.resources.aggregateStream };
}
