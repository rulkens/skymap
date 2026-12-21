/** The depth frame a far-cleared placeholder arrives with: FAR_DEPTH never reads it, so any values do. */
export const NO_DEPTH_FRAME = {
  invMvp: new Float32Array(16),
  camPosKm: [0, 0, 0] as const,
};
