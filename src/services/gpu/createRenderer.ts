import type { Renderer } from '../../@types/rendering/Renderer';
import type { RendererDef } from '../../@types/rendering/RendererDef';
import { createResource } from './resources/createResource';

/**
 * The only maker of a `Renderer`: materialises every resource the def declares. Pipelines are
 * not built here; `ready()` compiles `specs` when a row first asks.
 */
export function createRenderer<D extends RendererDef>(device: GPUDevice, def: D): Renderer<D> {
  const resources: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(def.resources)) {
    resources[name] = createResource(device, spec);
  }
  return { label: def.label, device, specs: def.specs, resources } as unknown as Renderer<D>;
}
