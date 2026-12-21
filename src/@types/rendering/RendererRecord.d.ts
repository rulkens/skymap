import type { Renderer } from './Renderer';

/** The renderers a row declares, by the name its function reads them under. `null` is one not built yet. */
export type RendererRecord = Readonly<Record<string, Renderer | null | undefined>>;
