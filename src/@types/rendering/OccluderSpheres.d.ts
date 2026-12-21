/** The frame's opaque bodies as eye-relative spheres (centre.xyz, radius.w, km): `count` live entries of `spheresKm`. */
export type OccluderSpheres = {
  readonly count: number;
  readonly spheresKm: Float32Array;
  /** One vec4 view per sphere slot over `spheresKm`, made with it so an upload allocates nothing. */
  readonly slotsKm: readonly Float32Array[];
};
