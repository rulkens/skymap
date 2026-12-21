import type { Materialized } from './resources/Materialized';
import type { RendererDef } from './RendererDef';

declare const rendererBrand: unique symbol;

/**
 * A renderer is a plain value: its `specs` and its materialised `resources`, nothing else.
 * Drawing, dispatching and uploading are free functions that take it; teardown is
 * `destroyRenderer`. Only `createRenderer` makes one (the brand), so a hand-built object
 * cannot be passed where a renderer is wanted.
 */
export type Renderer<D extends RendererDef = RendererDef> = {
  readonly label: string;
  readonly device: GPUDevice;
  readonly specs: D['specs'];
  readonly resources: Materialized<D['resources']>;
  readonly [rendererBrand]: D;
};
