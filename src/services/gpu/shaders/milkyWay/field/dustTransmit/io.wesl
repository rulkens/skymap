// dustTransmit/io.wesl — DustTransmitLayers, the fragment output of the
// per-pixel dust transmittance pass: the four slices' RGB attenuations
// (twelve lanes) packed across the three layers of dustTransmitTex.
//
//   layer | r    | g    | b    | a
//   0     | T0.r | T0.g | T0.b | T1.r
//   1     | T1.g | T1.b | T2.r | T2.g
//   2     | T2.b | T3.r | T3.g | T3.b
//
// dustAttenuation.wesl's componentEmission unpacks the same table.

struct DustTransmitLayers {
  @location(0) layer0: vec4<f32>,
  @location(1) layer1: vec4<f32>,
  @location(2) layer2: vec4<f32>,
}
