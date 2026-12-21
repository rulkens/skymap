import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';

/** One `drawStarPoints` call's view and the shared star appearance (the survey stage reads the same, so a famous leaf and a survey leaf match). */
export type StarPointFrame = {
  /** View-projection rebased into the same camera-relative frame as the stars' positions. */
  readonly viewProj: Float32Array;
  readonly viewportPx: Vec2;
  /** Base dot radius, the `starCatalogs.sizePx` slider. */
  readonly sizePx: number;
  /** The exposure trim, already folded with the camera-distance ramp. */
  readonly brightness: number;
  /** The target's pixels per radian. */
  readonly pxPerRad: number;
  /** `FrameView.viewSlot`: which block of the ring this call writes. */
  readonly viewSlot: number;
  /** `@group(1)`, the Layer's `extinctionBindGroup` this view. */
  readonly extinction: GPUBindGroup;
};
