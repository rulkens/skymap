// eye/retinaLayersFragment.wesl — the OCT patch as a solid of tissue under the shared tissue light,
// each band's colour scaled by the scan's backscatter where the fragment stands (retinaLayers.wesl).
// From the vitreous the ILM shows the nearly clear retina over the fundus; from outside a side wall
// shows the band behind it. Seen from inside a band, which only a cut allows, a face stands for
// the band's section in the cut plane: the scan at the plane point, the plane's normal, at the
// plane along the ray (back-face capping), so the stack reads as a flat cut and wins over the cut
// face drawn into the same plane later. Two volume reads: a band's code and its local mean, or the
// ILM's two taps from the vitreous.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::retinaLayers::OUTSIDE_BAND;
import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayers::SCAN_BM_ROW;
import package::eye::retinaLayers::bandAlbedoAt;
import package::eye::retinaLayers::macularTransmittance;
import package::eye::retinaLayers::scanLod;
import package::eye::retinaLayers::scanScatter;
import package::eye::retinaLayers::scanTexel;
import package::eye::retinaPatch::retinaPatchHolds;
import package::eye::retinaPatch::retinaPatchRim;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;

// Wet, cut soft tissue: a broad faint sheen [M].
const BAND_ROUGHNESS: f32 = 0.35;
const BAND_HEAD_ON_REFLECTANCE: f32 = 0.02;
// Within PULL / SHARE (3.2 mm) behind the plane a fragment of the patch takes this share of its
// distance past it, pulled this far in front of it: the order along a ray holds, so the first face
// hit decides (an inside face first means the plane cuts that band), all of it ahead of the cut
// face. Farther back it keeps its depth, so a far cut leaves the parts in front of it in front.
const SECTION_DEPTH_SHARE: f32 = 0.0625;
const SECTION_PULL_MM: f32 = 0.2;
// A ray closer than this to parallel with the plane has no stable crossing.
const PARALLEL_GUARD: f32 = 1e-4;
// A section's footprint stretches as 1 / cos of the view's tilt off its normal, capped here.
const SECTION_GRAZING_COS: f32 = 0.2;
// The retina from the vitreous is nearly clear: the fundus under it, reflectance about 1, 2.5 and
// 8% in blue, green and red [S] (Delori & Pflibsen 1989), through the macular pigment twice and
// dimmed where a vessel shadows the ellipsoid zone (OUTER_TAP_ROWS above BM, against its clear
// scatter), under a faint milky veil from the nerve fibres NFL_TAP_ROWS below the ILM [M]. The
// smooth ILM reflects as a film only, which gives the foveal reflex; a broad lobe would turn the
// clear retina milky at grazing views.
const FUNDUS_ALBEDO = vec3<f32>(0.08, 0.025, 0.01);
const VEIL_ALBEDO = vec3<f32>(0.03, 0.03, 0.033);
const NFL_TAP_ROWS: f32 = 5.0;
const OUTER_TAP_ROWS: f32 = 8.0;
const OUTER_CLEAR_SCATTER: f32 = 0.6;
const ILM_FILM: f32 = 0.12;

struct RetinaLayersOut {
  @location(0) colour: vec4<f32>,
  @builtin(frag_depth) depth: f32,
};

fn innerSurfaceAlbedo(texel: vec3<f32>, lod: f32) -> vec3<f32> {
  let veil = scanScatter(texel + vec3<f32>(0.0, 0.0, NFL_TAP_ROWS), lod);
  let outer = scanScatter(vec3<f32>(texel.xy, SCAN_BM_ROW - OUTER_TAP_ROWS), lod);
  let shadow = clamp(outer / OUTER_CLEAR_SCATTER, 0.0, 1.0);
  return FUNDUS_ALBEDO * shadow * macularTransmittance(texel, 2.0) + VEIL_ALBEDO * veil;
}

@fragment
fn fs(in: RetinaLayersVertexOut) -> RetinaLayersOut {
  // Before any branch: the pixel's footprint picks the scan's mip. A section's face lies behind
  // the plane, often edge-on, so its own footprint would blur the cut: it takes the pixel's angle.
  var footprintMm = length(fwidth(in.positionMm));
  let pixelRad = length(fwidth(normalize(in.positionMm - eye.cameraPosMm)));
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let toFragment = in.positionMm - eye.cameraPosMm;
  let distanceMm = length(toFragment);
  let view = toFragment / distanceMm;
  let faceNormal = normalize(in.normal);
  let cameraInFront = dot(faceNormal, view) < 0.0;
  let nearBand = select(in.bands.y, in.bands.x, cameraInFront);
  let farBand = select(in.bands.x, in.bands.y, cameraInFront);
  var out: RetinaLayersOut;
  out.depth = in.clip.z;
  var point = in.positionMm;
  var normal = cutBevel(point, select(-faceNormal, faceNormal, cameraInFront));
  var band = farBand;
  let plane = eye.clipPlane;
  let across = dot(plane.xyz, view);
  let reachMm = (plane.w - dot(plane.xyz, eye.cameraPosMm)) / across;
  let pastMm = distanceMm - reachMm;
  if (abs(across) > PARALLEL_GUARD && reachMm > 0.0 && pastMm > 0.0 && pastMm < SECTION_PULL_MM / SECTION_DEPTH_SHARE
      && retinaPatchHolds(eye.cameraPosMm + view * reachMm)) {
    let behindMm = pastMm * SECTION_DEPTH_SHARE - SECTION_PULL_MM;
    let pulled = eye.cameraPosMm + view * (reachMm + max(behindMm, -0.5 * reachMm));
    let pulledClip = eye.viewProj * vec4<f32>(pulled, 1.0);
    out.depth = clamp(pulledClip.z / pulledClip.w, 0.0, 1.0);
    if (nearBand != OUTSIDE_BAND) {
      point = eye.cameraPosMm + view * reachMm;
      normal = select(plane.xyz, -plane.xyz, across > 0.0);
      band = nearBand;
      footprintMm = pixelRad * reachMm / max(abs(across), SECTION_GRAZING_COS);
    }
  }
  let texel = scanTexel(point);
  let lod = scanLod(footprintMm);
  var tissue = Tissue(vec3<f32>(0.0), BAND_ROUGHNESS, BAND_HEAD_ON_REFLECTANCE, 0.0, 0.0, normal);
  if (band == 0u && nearBand == OUTSIDE_BAND && in.bands.z == 0u) {
    tissue.albedo = innerSurfaceAlbedo(texel, lod);
    tissue.film = ILM_FILM;
    tissue.f0 = 0.0;
    tissue = retinaPatchRim(tissue, point, texel, footprintMm);
  } else {
    tissue.albedo = bandAlbedoAt(band, texel, lod);
  }
  out.colour = vec4<f32>(tissueRadiance(point, normal, normal, view, tissue, 0.0), 1.0);
  return out;
}
