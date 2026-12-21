import type { Renderer } from '../../@types/rendering/Renderer';
import { destroyReachable } from './destroyReachable';

/**
 * Destroys every GPU buffer, texture and query set reachable from `renderer.resources`
 * (`destroyReachable`). A texture shared between two renderers must live in one.
 */
export function destroyRenderer(renderer: Renderer): void {
  destroyReachable(renderer.resources);
}
