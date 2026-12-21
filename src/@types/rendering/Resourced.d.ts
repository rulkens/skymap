import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/**
 * A renderer seen only through its `device` and `resources`: what a helper that touches no
 * pipeline asks for, so a `Renderer` and a `Ready` (whose `pipelines` differ) are both accepted.
 */
export type Resourced<D extends RendererDef = RendererDef> = Omit<Renderer<D>, 'pipelines'>;
