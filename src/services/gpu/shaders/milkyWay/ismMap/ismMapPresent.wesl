// milkyWay/ismMap/ismMapPresent.wesl — presents the fluid generator's packed
// output (ismMapFluidPack.wesl), crossfaded with the analytic field's
// emission draw by weight render.ismMapViewIntensity, same seam as
// dustPresent.wesl.
//
// Unlike dustPresent.wesl's 1:1 texel read (its map is already screen-space),
// ismMapTex is GALAXY-FRAME log-polar: this shader reconstructs the camera
// ray per fragment (io.wesl's basis, cameraRayFromUv) and intersects the
// disc plane (y=0 — warp ignored, a diagnostic-only simplification) to find
// the (r, theta) texel to sample, decoupling this pass's target resolution
// from the map's own (avoids the decimation trap in research doc §17.1).

import package::lib::fullscreenTri::fullscreenVertex;
import package::lib::fullscreenTri::FullscreenOut;
import package::lib::camera::cameraRayFromUv;
import package::lib::util::rayPlaneY0;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::ismMap::ismMapPresentLib::logPolarUv;
import package::milkyWay::ismMap::ismMapPresentLib::ismMapEdgeFade;
import package::milkyWay::ismMap::ismMapGrid::IsmMapGrid;

// Mirrors dustParticleCloud.ts's DUST_SURVIVAL_FLOOR_FRAC — parity-tested in
// constants.parity.test.ts. A texel below this FRACTION of ITS OWN RING'S
// mean dust reads as zero density here the same way a map-seeded particle
// there is dropped by the S3 alive gate, so a texel that would never survive
// placement never glows in this view either. Ring-relative, not global: a
// cavity is faint RELATIVE TO ITS RING, not relative to the whole disc — see
// dustParticleCloud.ts's own doc on the TS twin for why a global floor would
// mass-cull the outer disc's honestly fainter (but legitimately placed)
// splats.
const DUST_SURVIVAL_FLOOR_FRAC: f32 = 0.01;

// The stars tracer's natural range is ~0..11 (p99 on the default map), not the
// 0..1 the palette below assumes; 1/p99 brings it in so the stars weight stays
// neutral at 1 like the other channels.
const ISM_STARS_DISPLAY_SCALE: f32 = 0.1;

// grid: the log-radial bounds THIS galaxy's grid was built over
// (buildGalaxyIsmMapArmForcing.ts's ismMapGridRadius) — written once per ISM-map
// rebuild, not every frame like io.wesl's 'uniforms' above.
@group(0) @binding(1) var ismMapTex: texture_2d<f32>;
@group(0) @binding(2) var ismMapSmp: sampler;
@group(0) @binding(3) var<uniform> grid: IsmMapGrid;
// One f32 per ring (createIsmMapOutput.ts's ringMeansBuffer/writeRingMeans;
// formerly dustParticleCloud.ts's own ismMapRingMeans call before Task 16
// deleted its placement body) — the radial envelope's own divisor,
// ring-indexed below. 'arrayLength' reads the
// binding's own element count rather than a second mirrored ISM_MAP_RINGS
// constant, so the two sides can never drift on how many rings there are.
@group(0) @binding(4) var<storage, read> ringMeans: array<f32>;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  return fullscreenVertex(vertexIndex);
}

@fragment
fn fs(input: FullscreenOut) -> @location(0) vec4<f32> {
  // FullscreenOut carries 'uv' (its @builtin(position) is FRAMEBUFFER
  // pixels in the fragment stage, not NDC) — cameraRayFromUv undoes
  // fullscreenVertex's own uv transform to recover the NDC
  // fieldSplat/fragment.wesl's fs reconstructs its ray from.
  let rayDir = cameraRayFromUv(input.uv, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);
  let rayOrigin = uniforms.eye.xyz;

  // Disc-plane (y=0) intersection; a ray parallel to or diverging from the
  // plane has nothing to show.
  let hitDistance = rayPlaneY0(rayOrigin, rayDir);
  if (hitDistance <= 0.0) {
    return vec4<f32>(0.0);
  }
  let hit = rayOrigin + rayDir * hitDistance;

  let uvGrid = logPolarUv(hit, grid.rMin, grid.rMax);
  if (uvGrid.z < 0.5) {
    return vec4<f32>(0.0);
  }
  let azT = uvGrid.x;
  let ringT = uvGrid.y;
  let texel = textureSampleLevel(ismMapTex, ismMapSmp, vec2<f32>(azT, ringT), 0.0);

  let edgeFade = ismMapEdgeFade(ringT);

  let gas = texel.x;
  let stars = texel.y;
  let old = texel.z;
  // The conserved dust channel (ismMapFluidPack.wesl's state.w, see
  // GalaxyIsmMap.ts's contract table) — written RAW there, so swept-shell
  // rims legitimately read above 1, up to the snowplough's 8.0 ceiling.
  let dust = texel.w;
  // Presentation palette, NOT physics: one hue band per channel (gas blue,
  // stars yellow, activity magenta, dust green; white is only the seeding
  // composite), distinct from dustPresent's red-orange and bubble's violet/cyan.
  // Peaks are deliberately unequal (gas 0.35, activity 1.3 above the Reinhard
  // linear range), so ismMapChannels is how you see the gas at all. Dust is
  // weighted raw, un-clamped: the slider pulls rim overshoot back, not a clip.
  let gasColor = vec3<f32>(0.06, 0.12, 0.35) * gas * uniforms.ismMapChannels.x;
  let oldColor = vec3<f32>(1.3, 0.25, 1.15) * old * uniforms.ismMapChannels.z;
  let starsColor = vec3<f32>(1.0, 0.85, 0.15) * stars * ISM_STARS_DISPLAY_SCALE * uniforms.ismMapChannels.y;
  let dustColor = vec3<f32>(0.2, 1.0, 0.25) * dust * uniforms.ismMapChannels.w;

  // The fifth, composite term: NOT another raw-channel isolation like the
  // four above — this MIRRORS ismMapDustCdfScan.wesl's evalWeight (the GPU
  // placement CDF's own density term, formerly dustParticleCloud.ts's
  // density callback passed to buildIsmMapDustCdf before Task 16 deleted
  // that CPU body) exactly, so seeding can be judged directly instead of
  // inferred from channels an ambient pedestal can glow in without
  // contributing placement mass. Change both together. No ambient
  // subtraction: the pedestal is seeded ambient*gasProfile(r) and advected,
  // not held uniform, so it is itself part of the structure placement seeds
  // into. Two terms, exactly like evalWeight: a STRUCTURAL radial envelope
  // (ringMean/globalMean) the cap never touches, times a within-ring ratio
  // the cap DOES clamp — see that function's own comment for why capping
  // the envelope itself would let the outer disc's sheer texel count win a
  // contrast fight against the inner disc. Shown BEFORE texel-area
  // weighting: the CDF multiplies by area, so outer texels weigh more in
  // placement than they glow here.
  let globalMean = uniforms.bubbleView.w;
  let cap = uniforms.bubbleView.z;
  let rings = arrayLength(&ringMeans);
  let ringIdx = u32(clamp(round(ringT * f32(rings - 1u)), 0.0, f32(rings - 1u)));
  let ringMean = ringMeans[ringIdx];
  // Guarded exactly like evalWeight (dust <= 0 or ringMean <= 0 -> 0, no NaN
  // from a 0/0 divide) AND the SAME survival floor placeDust.wesl applies
  // post-placement — a texel below it would never keep a particle placed
  // there, so it reads as dark here too rather than glowing at a density
  // nothing downstream survives at.
  var seedingDensity = 0.0;
  if (
    globalMean > 0.0 && dust > 0.0 && ringMean > 0.0
      && dust >= DUST_SURVIVAL_FLOOR_FRAC * ringMean
  ) {
    let local = dust / ringMean;
    // 0 = uncapped, matching dustPlacementCap's own default.
    let capped = select(local, min(local, cap), cap > 0.0);
    seedingDensity = (ringMean / globalMean) * capped;
  }
  // Neutral white: the only white in the palette, so the composite reads as
  // its own layer.
  let seedingColor = vec3<f32>(1.3, 1.3, 1.3) * seedingDensity * uniforms.bubbleView.y;

  let color = (gasColor + oldColor + starsColor + dustColor + seedingColor) * edgeFade;

  // debugView.y is this view's own crossfade weight (io.wesl's debugView
  // doc), same role as dustPresent.wesl's debugView.x multiply.
  return vec4<f32>(color * uniforms.debugView.y, 0.0);
}
