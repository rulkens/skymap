import type { Materialized } from '../../../../@types/rendering/resources/Materialized';
import type { TexturedBodyId } from '../@types/TexturedBodyId';
import type { TexturedBodyRenderer } from '../@types/TexturedBodyRenderer';
import type { TexturedBodyResourceSpecs } from '../@types/TexturedBodyResourceSpecs';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';

/** One body's map layers and uniform buffer, made on the body's first touch. */
export function texturedBodyResourcesOf(
  renderer: Pick<TexturedBodyRenderer, 'device' | 'resources'>,
  bodyId: TexturedBodyId,
): Materialized<ReturnType<TexturedBodyResourceSpecs['bodies']['make']>> {
  return resourcesFor(renderer.device, renderer.resources.bodies, bodyId);
}
