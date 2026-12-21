import type { BodyMapLayers } from '../../../../@types/rendering/resources/BodyMapLayers';
import type { TexturedBodyId } from '../@types/TexturedBodyId';
import type { TexturedBodyRenderer } from '../@types/TexturedBodyRenderer';

/** One body's map layers and uniform buffer out of the renderer's flat resource record. */
export function texturedBodyResourcesOf(
  renderer: Pick<TexturedBodyRenderer, 'resources'>,
  bodyId: TexturedBodyId,
): { readonly maps: BodyMapLayers; readonly uniforms: GPUBuffer } {
  return {
    maps: renderer.resources[`${bodyId}Maps`],
    uniforms: renderer.resources[`${bodyId}Uniforms`],
  };
}
