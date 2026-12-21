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
  readonly label: string;
  readonly specs: S;
  readonly resources: R;
};
