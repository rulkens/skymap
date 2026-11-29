import type { EyeSubLayerId } from '../subLayers/EyeSubLayerId';

/** The cut face's GPU side (`createCutFaceDraw`): recorded only while a cut is active, after the
 * renderer has bound group 0 and written the plane into the eye uniforms. */
export type EyeCutFaceDraw = {
  /** The solid tissues whose sub-layer is on, among the opaque draws; writes the look table
   * `drawClear` reads too. */
  readonly drawOpaque: (
    pass: GPURenderPassEncoder,
    subLayers: Readonly<Record<EyeSubLayerId, boolean>>,
    screenDoor?: boolean,
  ) => void;
  /** The clear tissues (lens, cornea), blended after every other draw: the plane is nearer than
   * anything the cut keeps, so last is back to front. */
  readonly drawClear: (pass: GPURenderPassEncoder) => void;
  /** The solid tissues where the see-through window opens them (`drawOpaque` leaves those out),
   * blended; its pipeline is built on the first call. */
  readonly drawSeeThrough: (pass: GPURenderPassEncoder) => void;
  readonly destroy: () => void;
};
