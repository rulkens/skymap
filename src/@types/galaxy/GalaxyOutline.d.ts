/** A drawn outline in the disc plane, centred on the galaxy. Axes are shares of the outer radius. */
export type GalaxyOutline = {
  readonly a: number; // half-axis along `angle`
  readonly b: number; // half-axis across it
  readonly angle: number; // radians, atan2(z, x)
};
