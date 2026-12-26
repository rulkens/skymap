import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import { releaseResources } from '../../../../services/gpu/resources/releaseResources';

/** Frees the velocity texture; dispatch and draw no-op until the next upload. */
export function clearFlowField(flow: FlowFieldRenderer): void {
  const { cubes } = flow.resources;
  for (const key of [...cubes.cache.keys()]) releaseResources(cubes, key);
}
