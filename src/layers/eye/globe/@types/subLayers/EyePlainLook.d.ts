/** How a plain inner part looks (shaders/eye/plainSurfaceFragment.wesl): a matte linear albedo and
 * the weight of a soft sheen of the light over it, 0 for none. */
export type EyePlainLook = {
  readonly albedo: readonly [number, number, number];
  readonly gloss: number;
};
