import type { ResourceSpecRecord } from './resources/ResourceSpecRecord';
import type { SpecRecord } from './SpecRecord';

/**
 * A renderer as data: its pipelines and the GPU resources it needs, each declared once.
 * Made by `rendererDef`, turned into a `Renderer` by `createRenderer`.
 */
export type RendererDef<
  S extends SpecRecord = SpecRecord,
  R extends ResourceSpecRecord = ResourceSpecRecord,
> = {
  /** Names the renderer in GPU debug labels and error messages. */
  readonly label: string;
  /** Every pipeline the renderer draws or dispatches with, by name. Compiled by `ready()`, not at creation. */
  readonly pipelines: S;
  /** Every GPU buffer, texture, sampler and CPU scratch the renderer owns, by name; `createRenderer` makes them all. */
  readonly resources: R;
};
