import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import { releaseKeyed } from '../../../../../../services/gpu/resources/releaseKeyed';
import type { IsmMapDef } from '../../@types/IsmMapDef';

/** The field's off edge: frees the textures and the staging; the fixed buffers stay for the renderer's life. */
export function releaseIsmMapResources(ism: Renderer<IsmMapDef>): void {
  releaseKeyed(ism.resources.textures);
  releaseKeyed(ism.resources.staging);
}
