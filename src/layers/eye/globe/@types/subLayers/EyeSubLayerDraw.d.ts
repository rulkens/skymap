/** One sub-layer's GPU side: records its meshes into the eye's pass, and frees them. */
export type EyeSubLayerDraw = {
  readonly draw: (pass: GPURenderPassEncoder) => void;
  readonly destroy: () => void;
};
