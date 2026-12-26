// Scalar volume fragment. Front-face culling rasterises only back faces, which exist wherever
// the cube projects, camera inside it or out, so neither case needs a branch. Each fragment
// rebuilds the camera ray, clips it to the local [0,1]³ AABB (intersectAabb clamps tMin to 0
// inside the cube) and marches front to back.
//
// Output is premultiplied (rgb·a, a), over-composited within this field; the pipeline blends
// fields additively into the HDR target, so two fields sum.

import package::lib::fadeUniforms::FadeUniforms;
import package::lib::volumeRaymarch::localRayFromWorld;
import package::lib::volumeRaymarch::intersectAabb;
import package::lib::volumeRaymarch::sphericalEnvelope;
import package::lib::volumeSample::RegionSpans;
import package::lib::volumeSample::RegionUniforms;
import package::lib::volumeSample::regionSpan;
import package::lib::volumeSample::sampleVolume;
import package::lib::volumeSample::volumeLodOffset;
import package::scalarVolume::io::VolumeUniforms;
import package::scalarVolume::io::VsOut;
import package::scalarVolume::constants::LEVEL_TINTS;
import package::scalarVolume::transfer::applyContrastWindow;
import package::scalarVolume::transfer::highlightGain;

@group(0) @binding(0) var<uniform> uniforms: VolumeUniforms;
@group(0) @binding(1) var volume: texture_3d<f32>;
@group(0) @binding(2) var volumeSampler: sampler;
// The palette LUT is an N x 1 2D texture, never texture_1d: WGSL has no textureSampleLevel for
// texture_1d, and iOS WebKit rejects it at compile time (dropping every frame), unlike Tint.
@group(0) @binding(3) var palette: texture_2d<f32>;
@group(0) @binding(4) var paletteSampler: sampler;
// r8unorm blue-noise ranks: size wide, slices × size tall (see the jitter below).
@group(0) @binding(5) var jitterMask: texture_2d<f32>;

@group(1) @binding(0) var<uniform> fade: FadeUniforms;

@group(2) @binding(0) var<uniform> region: RegionUniforms;
@group(2) @binding(1) var regionTex: texture_3d<f32>;
@group(2) @binding(2) var regionSampler: sampler;
override REGION: u32 = 0u;   // 0 base only, 1 steady, 2 fading
// The "Colour by level" debug view: each step shaded by where it read (LEVEL_TINTS[fieldSample.level]), at
// twice the palette's luminance; off compiles it out.
override LEVELS: bool = false;

const SATURATION_THRESHOLD: f32 = 0.99;

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  // lib::volumeRaymarch carries the normalize-after-invModel landmine.
  let ray = localRayFromWorld(uniforms.invModelMatrix, uniforms.cameraPosWorld, in.worldPos);
  let rayOriginLocal = ray.origin;
  let rayDirLocal = ray.dir;

  let tRange = intersectAabb(rayOriginLocal, rayDirLocal, vec3<f32>(0.0), vec3<f32>(1.0));
  let tMin = tRange.x;
  let tMax = tRange.y;
  if (tMax <= tMin) {
    discard;
  }

  let stepLength = (tMax - tMin) / uniforms.steps;
  // Jitter the start by [0, stepLength), or one shared step phase shows as a grid sliding across
  // the cube. Blue-noise mask (64² slices stacked vertically), slice picked by frame and toroidal
  // in time: any `slices` consecutive frames read each slice once, so the running mean converges.
  let maskDims = textureDimensions(jitterMask);
  let slices = maskDims.y / maskDims.x;
  let frame = u32(uniforms.jitterIndex);
  let texel = vec2<u32>(in.clip.xy) % vec2<u32>(maskDims.x);
  let maskValue = textureLoad(jitterMask, vec2<u32>(texel.x, (frame % slices) * maskDims.x + texel.y), 0).r;
  let jitter = maskValue * stepLength;
  let mpcPerT = length((uniforms.modelMatrix * vec4<f32>(rayDirLocal, 0.0)).xyz);
  let lodOffset = volumeLodOffset(mpcPerT, uniforms.cam.pxPerRad, uniforms.baseVoxelMpc);
  var spans = RegionSpans(vec2<f32>(0.0), vec2<f32>(0.0), vec2<f32>(0.0));
  if (REGION != 0u) {
    let tGate = uniforms.cam.pxPerRad * region.voxelMpc / mpcPerT;
    spans.settledSpan = regionSpan(rayOriginLocal, rayDirLocal, region.settledLo, region.settledHi, tGate);
    if (REGION == 2u) {
      spans.intoSpan = regionSpan(rayOriginLocal, rayDirLocal, region.intoLo, region.intoHi, tGate);
      spans.outSpan = regionSpan(rayOriginLocal, rayDirLocal, region.outLo, region.outHi, tGate);
    }
  }
  // Opacity and the envelope stay in native-grid units, so a cropped box looks like the whole grid.
  let nativeStepLength = stepLength * length(uniforms.nativeBoxScale * rayDirLocal);
  let maxLod = f32(textureNumLevels(volume) - 1u);
  var accum = vec4<f32>(0.0);
  var rayDistance = tMin + jitter;
  for (var stepIndex = 0; stepIndex < i32(uniforms.steps); stepIndex = stepIndex + 1) {
    // Local [0,1]^3 is the stored box, so 'samplePos' is directly the texture coordinate.
    let samplePos = rayOriginLocal + rayDirLocal * rayDistance;
    let fieldSample = sampleVolume(volume, volumeSampler, regionTex, regionSampler, REGION, spans,
                                   region.texScale, region.fadeW, samplePos, rayDistance, lodOffset, maxLod);
    // The region takes the base tier's gain too (owner ruling 2026-11-27): the look is tuned to it.
    let sampleValue = min(fieldSample.value * uniforms.gain, 1.0);
    let window = applyContrastWindow(sampleValue, uniforms.contrast, uniforms.contrastCenter, uniforms.trim);
    let signedT = window.x;
    let visibility = window.y;
    // v = 0.5, the single texel row's centre, so clamp-to-edge never bleeds in a neighbour.
    let lut = textureSampleLevel(palette, paletteSampler, vec2<f32>(signedT, 0.5), 0.0);
    // Alpha ∝ nativeStepLength: the discrete optical-depth integral, path-length correct. Scaling
    // it with the ray's whole extent would lighten the blob as the camera enters it.
    let envelope = sphericalEnvelope(uniforms.nativeBoxOffset + samplePos * uniforms.nativeBoxScale,
                                     uniforms.envelopeInner, uniforms.envelopeOuter);
    let alpha = lut.a * uniforms.intensity * uniforms.densityScale * nativeStepLength
              * visibility * envelope;
    var rgb = lut.rgb * alpha * highlightGain(signedT, uniforms.contrastCenter, uniforms.exposure);
    if (LEVELS) {
      rgb = LEVEL_TINTS[fieldSample.level] * (2.0 * dot(lut.rgb, vec3<f32>(0.2126, 0.7152, 0.0722))) * alpha;
    }
    let contrib = vec4<f32>(rgb, alpha);
    // Front-to-back over-compositing within this field.
    accum = accum + (1.0 - accum.a) * contrib;
    if (accum.a > SATURATION_THRESHOLD) { break; }
    rayDistance = rayDistance + stepLength;
  }
  // A scalar on the whole premultiplied vec4 keeps the shape the additive blend expects.
  return accum * fade.opacity;
}
