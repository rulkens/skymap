import type { Renderer } from '../../@types/rendering/Renderer';
import { destroyResources } from './destroyResources';

/** Frees every GPU object `renderer.resources` holds (`destroyResources`). Teardown of a whole renderer; never the device. */
export function destroyRenderer(renderer: Renderer): void {
  destroyResources(renderer.resources);
}
