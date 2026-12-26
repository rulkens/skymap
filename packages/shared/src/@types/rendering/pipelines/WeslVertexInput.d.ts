/** One `@location` input of a vertex entry point as `weslVertexInputs` reads it: the WGSL name and type (`vec3<f32>`, `u32`), without any buffer format. */
export type WeslVertexInput = {
  readonly location: number;
  readonly type: string;
};
