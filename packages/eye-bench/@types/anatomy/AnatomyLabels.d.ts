import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { EyeView } from '../../../../src/layers/eye/globe/@types/EyeView';
import type { ScreenRectPx } from '../../../../src/@types/rendering/ScreenRectPx';

/** The anatomy labels' host: laid out on the CPU each frame, drawn into the present pass. */
export type AnatomyLabels = {
  /** Lays out and uploads this frame's labels for `view` on a canvas of the given size. */
  readonly update: (
    view: EyeView,
    pupilRadiusMm: number,
    canvas: {
      readonly width: number;
      readonly height: number;
      readonly pxScale: number;
      /** What the panel leaves of the canvas: no label, leader or dot is laid out past it. */
      readonly freePx: ScreenRectPx;
    },
    nowMs: number,
    /** What is drawn: a part's label shows only while its sub-layer is and its anchor is in sight (`isPartShown`). */
    flags: EyeDrawFlags,
  ) => void;
  readonly draw: (pass: GPURenderPassEncoder) => void;
};
