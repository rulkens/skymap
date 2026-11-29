// eye/retinaLayersSurface.wesl — the OCT patch as a solid of tissue under the shared tissue light,
// each band's colour scaled by the scan's backscatter where the fragment stands (retinaLayers.wesl).
// From the vitreous the ILM shows the nearly clear retina over the fundus, the retina map lit as
// the mesh round it is (retinaPatch.wesl `retinaPatchTop`); from outside a side wall shows the band
// behind it. Seen from inside a band, which only a cut allows, a face stands for the band's section
// in the cut plane: the scan at the plane point, the plane's normal, at the plane along the ray
// (back-face capping), so the stack reads as a flat cut and wins over the cut face drawn into the
// same plane later. Reads: a band's code and local mean, plus the flow map in the plexus bands; the
// ILM two maps and, up close, the capillary map; the floor the tissue window bares one map.
// Shared by the patch's passes (retinaLayersFragment.wesl, under a cut retinaLayersSectionFragment).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::retina::fundusFloorRadiance;
import package::eye::retina::retinaChart;
import package::eye::retinaLayers::BM_BELOW_WALL_MM;
import package::eye::retinaLayers::OUTSIDE_BAND;
import package::eye::retinaLayers::RPE_BAND;
import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayers::WALL_CENTRE_Z_MM;
import package::eye::retinaLayers::WALL_RADIUS_MM;
import package::eye::retinaLayers::bandAlbedoAt;
import package::eye::retinaLayers::scanLod;
import package::eye::retinaLayers::scanTexel;
import package::eye::retinaPatch::retinaPatchHolds;
import package::eye::retinaPatch::retinaPatchTop;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::eye::tissueWindow::tissueWindowClearStop;
import package::eye::tissueWindow::tissueWindowClears;
import package::eye::tissueWindow::tissueWindowDistance;
import package::eye::tissueWindow::tissueWindowOpenStop;
import package::eye::tissueWindow::tissueWindowOpens;
import package::lib::analyticSphere::UvGradients;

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

// The shaded colour and the depth a section pulls it to.
struct RetinaLayersShade {
  colour: vec4<f32>,
  depth: f32,
};

// `sections` picks the fragments a draw shades: those a section pulls in front of the cut (the
// section pass), or the rest, which keep their own depth; each pass discards the other's first.
// Both discard what the tissue window takes (tissueWindow.wesl), judged for a pulled face at
// its ray's crossing of the plane, so every face along it agrees.
fn retinaLayersSurface(in: RetinaLayersVertexOut, sections: bool) -> RetinaLayersShade {
  // Before any branch: the pixel's footprint picks the scan's mip. A section's face lies behind
  // the plane, often edge-on, so its own footprint would blur the cut: it takes the pixel's angle.
  var footprintMm = length(fwidth(in.positionMm));
  let pixelRad = length(fwidth(normalize(in.positionMm - eye.cameraPosMm)));
  // The top's map gradients, as the retina mesh takes them; only the top reads at this point.
  let chart = retinaChart(in.positionMm);
  let gradients = UvGradients(dpdx(chart.uv), dpdy(chart.uv));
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
  var out = RetinaLayersShade(vec4<f32>(0.0), in.clip.z);
  var point = in.positionMm;
  var normal = cutBevel(point, select(-faceNormal, faceNormal, cameraInFront));
  var band = farBand;
  let plane = eye.clipPlane;
  let across = dot(plane.xyz, view);
  let reachMm = (plane.w - dot(plane.xyz, eye.cameraPosMm)) / across;
  let pastMm = distanceMm - reachMm;
  let pulls = abs(across) > PARALLEL_GUARD && reachMm > 0.0 && pastMm > 0.0
    && pastMm < SECTION_PULL_MM / SECTION_DEPTH_SHARE && retinaPatchHolds(eye.cameraPosMm + view * reachMm);
  if (pulls != sections) {
    discard;
  }
  if (pulls) {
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
  // The window opens the neural retina only: a face that shows the pigment epithelium or deeper,
  // the floor under the cells, stays. The top and a section go where it opens; a face between two
  // inner layers, which only the window shows, where it clears. Every face a section pulls is
  // judged at the plane, whatever its band: one left there would be pulled over the cells behind
  // the plane. The path is the costliest part of the test: the floor's faces skip it.
  let top = band == 0u && nearBand == OUTSIDE_BAND && in.bands.z == 0u;
  let innerFace = !pulls && !top;
  if (band < RPE_BAND || pulls) {
    let windowMm = tissueWindowDistance(select(in.positionMm, eye.cameraPosMm + view * reachMm, pulls), select(tissueWindowOpenStop(), tissueWindowClearStop(), innerFace));
    if (select(tissueWindowOpens(windowMm), tissueWindowClears(windowMm), innerFace)) {
      discard;
    }
  }
  // The pigment epithelium seen from the neural retina's side, which only the window bares: the
  // fundus under the retina, not its section's melanin, its light held on BM's sphere (parallel
  // to the wall). Never pulled (a pulled face shows its near band).
  let fundusFloor = band == RPE_BAND && nearBand < RPE_BAND;
  var radiance: vec3<f32>;
  if (top) {
    radiance = retinaPatchTop(point, chart, gradients, footprintMm);
  } else if (fundusFloor) {
    radiance = fundusFloorRadiance(point, chart, normal, gradients, vec3<f32>(0.0, 0.0, WALL_CENTRE_Z_MM), WALL_RADIUS_MM + BM_BELOW_WALL_MM);
  } else {
    let texel = scanTexel(point);
    let lod = scanLod(footprintMm);
    let tissue = Tissue(bandAlbedoAt(band, texel, lod), BAND_ROUGHNESS, BAND_HEAD_ON_REFLECTANCE, 0.0, 0.0, normal);
    radiance = tissueRadiance(point, normal, normal, view, tissue, 0.0);
  }
  out.colour = vec4<f32>(radiance, 1.0);
  return out;
}
