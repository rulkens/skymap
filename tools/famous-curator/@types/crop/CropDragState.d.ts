import type { Crop } from '../../ui/cropMath';

export type CropDragState = {
  handle: Handle;
  startX: number;
  startY: number;
  startCrop: Crop;
  /** on-screen px per source-image px at drag start */
  canvasScale: number;
  /**
   * For rotation drags: cursor's angle relative to the crop center at
   * the moment of pointerdown.  Used to convert subsequent cursor
   * positions into a rotation delta from `startCrop.rotationDeg`.
   */
  startAngleRad?: number;
  /** Crop center in screen coords, captured at pointerdown. */
  centerScreenX?: number;
  centerScreenY?: number;
};
