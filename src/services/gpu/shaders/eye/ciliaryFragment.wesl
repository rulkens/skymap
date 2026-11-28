// eye/ciliaryFragment.wesl — the ciliary body: dark pigmented tissue, its inner face carrying the
// ciliary processes as radial folds over the front third (pars plicata) and smooth behind (pars
// plana). Two-sided like every inner part: the normal turns to face the camera, and "inner face"
// is told from the outward normal before that turn. No reads; the folds are relief and shade.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::tissueRadiance;
import package::eye::tissue::tissueRelief;
import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// Set per pipeline (`createCiliaryDraw`): the body's front and back z in the mesh, eye mm.
override CILIARY_FRONT_Z: f32 = -4.8;
override CILIARY_BACK_Z: f32 = -9.0;

// Linear albedo: pigmented epithelium, near black-brown; the processes' crests paler [M].
const PIGMENT_ALBEDO = vec3<f32>(0.045, 0.025, 0.016);
const CREST_ALBEDO = vec3<f32>(0.12, 0.07, 0.048);
const PLANA_ALBEDO = vec3<f32>(0.06, 0.034, 0.022);
// About 70 processes round the ring [S: 70-80, Hogan's Histology of the Human Eye]; ~0.8 mm
// high [S], each a little taller or shorter.
const PROCESS_COUNT: f32 = 70.0;
const PROCESS_HEIGHT_MM: f32 = 0.8;
const PROCESS_HEIGHT_SPREAD: f32 = 0.4;
// The pars plicata is the front third of the body [S: ~2 of ~6 mm]; folds rise over its back
// edge and taper at the iris root, over these shares of the body's length.
const PLICATA_SHARE: f32 = 0.36;
const PLICATA_RISE: f32 = 0.1;
const ROOT_TAPER: f32 = 0.06;
// Inner face: the outward normal points at the axis by at least this much (cosine).
const INNER_FACE_COS = vec2<f32>(-0.1, -0.4);

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  let radiusMm = length(point.xy);
  let radial = point.xy / max(radiusMm, 1e-6);
  let inner = smoothstep(INNER_FACE_COS.x, INNER_FACE_COS.y, dot(outward.xy, radial));
  // 0 at the back edge, 1 at the front (iris root).
  let forward = clamp((point.z - CILIARY_BACK_Z) / (CILIARY_FRONT_Z - CILIARY_BACK_Z), 0.0, 1.0);
  let plicata = smoothstep(1.0 - PLICATA_SHARE, 1.0 - PLICATA_SHARE + PLICATA_RISE, forward)
    * (1.0 - smoothstep(1.0 - ROOT_TAPER, 1.0, forward)) * inner;

  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));
  let fade = detailFade(TAU * radiusMm / PROCESS_COUNT, footprintMm);
  let processAt = atan2(point.y, point.x) / TAU * PROCESS_COUNT;
  let process = floor(processAt);
  let across = processAt - process;
  let ridge = 1.0 - (2.0 * across - 1.0) * (2.0 * across - 1.0);
  let crest = 1.0 + PROCESS_HEIGHT_SPREAD * (2.0 * hash21Hq(vec2<f32>(process - PROCESS_COUNT * floor(process / PROCESS_COUNT), 5.0)) - 1.0);
  let fold = ridge * crest * plicata * fade;
  let relief = tissueRelief(point, normal, PROCESS_HEIGHT_MM * fold);

  let albedo = mix(mix(PLANA_ALBEDO, PIGMENT_ALBEDO, plicata), CREST_ALBEDO, fold * ridge);
  let meridian = vec3<f32>(0.0, 0.0, 1.0) - normal * normal.z;
  let tissue = Tissue(albedo, 0.25, 0.03, 0.45, 0.3, select(vec3<f32>(radial, 0.0), normalize(meridian), length(meridian) > 1e-4));
  let radiance = tissueRadiance(point, normal, relief, view, tissue, length(fwidth(relief)));
  return vec4<f32>(radiance, 1.0);
}
