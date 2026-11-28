// eyeBench/io.wesl — the eye bench's present step reads its HDR scene by pixel, so its one
// varying is the clip position (packages/eye-bench/).

struct PresentVertexOut {
  @builtin(position) pos: vec4<f32>,
};
