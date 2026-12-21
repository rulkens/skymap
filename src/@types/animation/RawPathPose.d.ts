/** A path pose before it becomes a `CameraPose`: look-at target, look distance, yaw and pitch. */
export type RawPathPose = {
  tx: number;
  ty: number;
  tz: number;
  ld: number;
  yaw: number;
  pitch: number;
};
