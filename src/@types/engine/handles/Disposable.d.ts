import type { Renderer } from '../../rendering/Renderer';

/** A handle `disposeHandle` can tear down: a class-like value with `destroy()`, or a data `Renderer`. */
export type Disposable = { destroy(): void } | Renderer;
