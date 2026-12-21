import type { Renderer } from '../../rendering/Renderer';

/** A GPU handle's teardown: a legacy handle's own `destroy()`, or `destroyRenderer` for a data renderer. */
export type Disposable = { destroy(): void } | Renderer;
