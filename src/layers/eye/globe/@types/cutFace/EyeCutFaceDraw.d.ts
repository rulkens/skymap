import type { EyeSubLayerId } from '../subLayers/EyeSubLayerId';

/** The cut face's GPU side (`createCutFaceDraw`): recorded only while a cut is active, after the
 * renderer has bound group 0 and written the plane into the eye uniforms. */
export type EyeCutFaceDraw = {
  /** Shows the tissues whose sub-layer is on. */
  readonly draw: (
    pass: GPURenderPassEncoder,
    subLayers: Readonly<Record<EyeSubLayerId, boolean>>,
  ) => void;
  readonly destroy: () => void;
};
