import type { Renderer } from '../../@types/rendering/Renderer';
import type { RendererDef } from '../../@types/rendering/RendererDef';
import { createResource } from './resources/createResource';

/**
 * Turns a renderer definition into a renderer: creates every GPU buffer, texture and sampler its
 * `resources` declare. Pipelines are compiled later, by `ready()`, the first time a row draws with it.
 */
export function createRenderer<D extends RendererDef>(device: GPUDevice, def: D): Renderer<D> {
  const resources: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(def.resources)) {
    resources[name] = createResource(device, spec, `${def.label}.${name}`);
  }
  return {
    label: def.label,
    device,
    pipelines: def.pipelines,
    resources,
  } as unknown as Renderer<D>;
}
