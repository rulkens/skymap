// dustTransmit/fragment.wesl — turns dustMap's four depth-sliced optical
// depths into the four per-slice RGB attenuations, once per dust-map pixel.
// It depends on the pixel alone, so it runs here and not (seven vec3 exp) in
// every emission fragment of every component. Each slice attenuates only by
// the tau IN FRONT of it, so opacity can reach 100% as tau does (io.wesl's
// dustSlices doc). No dust gives exactly 1 in every lane.

import package::lib::fullscreenTri::FullscreenOut;
import package::milkyWay::field::dustTransmit::io::DustTransmitLayers;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::dustMapTex;

// sliceTransmitRatio — (1 - exp(-opticalDepth)) / opticalDepth per channel,
// the exact closed form for emission spread uniformly through a homogeneous
// slab, relative to the slab's near face. opticalDepth -> 0 is a removable
// singularity (limit 1), but the literal expression is 0/0, so this is guarded per
// channel with select() — red/green/blue can straddle the threshold
// independently. 'safe' only feeds the branch select() discards.
fn sliceTransmitRatio(opticalDepth: vec3<f32>) -> vec3<f32> {
  let thin = vec3<f32>(1e-4);
  let safe = max(opticalDepth, thin);
  let ratio = (vec3<f32>(1.0) - exp(-safe)) / safe;
  return select(ratio, vec3<f32>(1.0), opticalDepth < thin);
}

@fragment
fn fs(input: FullscreenOut) -> DustTransmitLayers {
  // 1:1 load: this pass's target is allocated at the dust map's own size.
  let tau = textureLoad(dustMapTex, vec2<i32>(input.pos.xy), 0);
  let extinctionRgb = uniforms.dustExtinction.xyz;

  // Cumulative optical depth IN FRONT OF each slice: slice 0 sees none of
  // the column yet, slice k sees every slice nearer than it.
  let frontDepth1 = tau.x * extinctionRgb;
  let frontDepth2 = frontDepth1 + tau.y * extinctionRgb;
  let frontDepth3 = frontDepth2 + tau.z * extinctionRgb;

  // exp(-frontDepth_k), the transmittance of everything in front of the
  // slice, times the in-slice term.
  let sliceAtten0 = sliceTransmitRatio(tau.x * extinctionRgb);
  let sliceAtten1 = exp(-frontDepth1) * sliceTransmitRatio(tau.y * extinctionRgb);
  let sliceAtten2 = exp(-frontDepth2) * sliceTransmitRatio(tau.z * extinctionRgb);
  let sliceAtten3 = exp(-frontDepth3) * sliceTransmitRatio(tau.w * extinctionRgb);

  var out: DustTransmitLayers;
  out.layer0 = vec4<f32>(sliceAtten0, sliceAtten1.r);
  out.layer1 = vec4<f32>(sliceAtten1.gb, sliceAtten2.rg);
  out.layer2 = vec4<f32>(sliceAtten2.b, sliceAtten3);
  return out;
}
