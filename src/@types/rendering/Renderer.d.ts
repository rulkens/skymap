import type { SpecRecord } from './SpecRecord';

/**
 * A renderer is a plain value: what a body of drawing needs on the GPU, nothing else. Drawing,
 * dispatching and uploading are free functions that take it. `specs` declares its pipelines
 * once; `resources` holds its GPU objects and scratch, as visible fields that only named
 * functions change (`setBodyMap`, `resizeSkyViewLuts`). Teardown is `destroyRenderer`.
 */
export type Renderer<S extends SpecRecord = SpecRecord, R = unknown> = {
  readonly label: string;
  readonly device: GPUDevice;
  readonly specs: S;
  readonly resources: R;
};
