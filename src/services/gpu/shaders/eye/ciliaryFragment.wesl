// eye/ciliaryFragment.wesl — the ciliary body's inner face (ciliary_body.py), whose processes are
// geometry: pale where they stand high, dark in the valleys between and over the pars plana, with
// their knobbly surface as relief from noise in model space, so a cut slices it consistently. At the
// ora the colour and wetness hand over to the retina's (oraSerrata.wesl). Front faces look into the
// eye; a back face seen through a cut is a process's inside, painted as its section on the plane.
// No reads; reflections only of what the cut lets in (`shadeTissue`).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeCiliaryVertexOut;
import package::eye::oraSerrata::ORA_ALBEDO;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::shadeTissue;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise3;
import package::eye::tissueStructure::CILIARY_PROCESS_COUNT;
import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// Set per pipeline (`createCiliaryDraw`): the ora serrata's z (`oraSerrataZMm`), mm.
override ORA_Z_MM: f32 = -9.0;

// ciliary_body.py: the pars plicata's length behind the iris root and a head's nominal height, mm.
const PLICATA_MM: f32 = 2.0;
const HEAD_HEIGHT_MM: f32 = 0.9;
// Linear albedo. Crests: clear epithelium over a vascular stroma, the adult's losing their pigment
// [S: Duane's Foundations ch. 13], "white" seen from behind [S: Duane], greyish pink by endoscope
// [S: Seibold 2015]. Flanks: the clear layer thinner over the pigmented one. Valleys of Kuhnt and the
// pars plana: the pigmented epithelium bare, the plana paler than the band at the ora [S: Duane].
// Values [M].
const CREST_ALBEDO = vec3<f32>(0.3, 0.225, 0.205);
const FLANK_ALBEDO = vec3<f32>(0.09, 0.055, 0.042);
const VALLEY_ALBEDO = vec3<f32>(0.03, 0.02, 0.015);
const PLANA_ALBEDO = vec3<f32>(0.05, 0.031, 0.021);
// The dark band at the ora, 1.5-2 mm wide [S: Duane]. The pars plana's striae, pigmented ridges
// continuing the valleys [S: Duane], one per major process (`CILIARY_PROCESS_COUNT`, its valleys
// back on their even angles over the pars plana): width, darkening, wander in pitches [M].
const ORA_BAND_MM: f32 = 1.75;
const STRIA_WIDTH_MM: f32 = 0.05;
const STRIA_DARKENING: f32 = 0.35;
const STRIA_WANDER: f32 = 0.4;
// One blotch field (cells about a process wide) serves both regions: the striae's wander and
// patchiness on the pars plana, the crests' pallor on the plicata. Pigment loss is patchy, and
// whole processes differ, "variations in all measurements" [S: InTech 2012]: crest albedo x
// (1 +- PROCESS_TONE) per process, x (1 +- PALLOR) per blotch [M].
const BLOTCH_CELL_MM: f32 = 0.45;
const PALLOR: f32 = 0.3;
const PROCESS_TONE: f32 = 0.35;
// The processes' knobbly surface, "fine rugation", "knobby or warty" with age [S: Duane]: lobes of
// 0.1-0.2 mm in photographs [V: Moran CORE], one octave of relief, size and height [M]. Lobe tops
// are paler than the creases between them, by BEAD_CONTRAST over the lobe's range [V: Moran CORE].
const LOBE_CELL_MM: f32 = 0.09;
const LOBE_HEIGHT_MM: f32 = 0.035;
const BEAD_CONTRAST: f32 = 0.5;
// A valley floor between tall neighbours sees this share of the room [M].
const VALLEY_LIGHT: f32 = 0.55;
// Water on tissue reflects 2% head on [S: Fresnel, n 1.33]; the lobes blur it [M].
const WET_F0: f32 = 0.02;
const ROUGHNESS = vec2<f32>(0.15, 0.25); // pars plana, processes [M]
// The vitreous base stays stuck over the ora and the pars plana's back 2 mm [S: Sebag, The Vitreous]:
// gel-covered, matte at the ora like the retina beside it, wet further forward.
const VITREOUS_BASE_MM: f32 = 2.0;
// Inside a cut process: a vascular stroma [S: Duane], the cut face's ciliary look a shade redder,
// rimmed by the pigmented epithelium where the surface meets the plane [M].
const STROMA_ALBEDO = vec3<f32>(0.12, 0.045, 0.032);
const STROMA_CELL_MM: f32 = 0.04;
const RIM_MM: f32 = 0.03;
const RIM_TONE: f32 = 0.35;

// A value per process in [0, 1], `around` its angle in process pitches (crests near whole numbers):
// one hash per process, blended across the valley between two, so no step shows on a flank.
fn processTone(around: f32) -> f32 {
  let process = floor(around);
  let next = process + 1.0;
  return mix(hash21Hq(vec2<f32>(process - CILIARY_PROCESS_COUNT * floor(process / CILIARY_PROCESS_COUNT), 3.0)),
    hash21Hq(vec2<f32>(next - CILIARY_PROCESS_COUNT * floor(next / CILIARY_PROCESS_COUNT), 3.0)), smoothstep(0.0, 1.0, around - process));
}

@fragment
fn fs(in: EyeCiliaryVertexOut, @builtin(front_facing) intoEye: bool) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  let stand = in.process.x / HEAD_HEIGHT_MM;
  let plicata = 1.0 - smoothstep(PLICATA_MM, PLICATA_MM + 0.4, in.process.y);
  let crest = smoothstep(0.01, 0.12, stand) * plicata;

  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));
  let lobe = valueNoise3(point / LOBE_CELL_MM);
  let blotch = valueNoise3(point / BLOTCH_CELL_MM + 31.0);
  let knobbly = smoothstep(0.0, 0.4, stand) * plicata * select(0.0, 1.0, intoEye);
  let reliefMm = knobbly * LOBE_HEIGHT_MM * lobe * lobe * detailFade(LOBE_CELL_MM, footprintMm);
  let relief = tissueRelief(point, normal, reliefMm);
  let spread = length(fwidth(relief));
  let pitchMm = TAU * length(point.xy) / CILIARY_PROCESS_COUNT;
  let around = atan2(point.y, point.x) / TAU * CILIARY_PROCESS_COUNT;
  let offValleyMm = abs(fract(around + STRIA_WANDER * (blotch - 0.5)) - 0.5) * pitchMm;
  let stria = (1.0 - smoothstep(0.0, STRIA_WIDTH_MM, offValleyMm)) * detailFade(2.0 * STRIA_WIDTH_MM, footprintMm)
    * blotch;

  let plane = eye.clipPlane;
  let behindPlaneMm = plane.w - dot(plane.xyz, point);
  if (!intoEye && dot(plane.xyz, plane.xyz) > 0.0 && behindPlaneMm >= 0.0) {
    let across = dot(plane.xyz, view);
    let section = point + view * (behindPlaneMm / select(across, -1e-6, abs(across) < 1e-6));
    let rim = 1.0 - smoothstep(0.0, RIM_MM, behindPlaneMm);
    let mottle = 0.85 + 0.3 * valueNoise3(section / STROMA_CELL_MM);
    let face = select(plane.xyz, -plane.xyz, across > 0.0);
    let cut = Tissue(STROMA_ALBEDO * mottle * mix(1.0, RIM_TONE, rim), ROUGHNESS.y, WET_F0, 0.0, 0.0, vec3<f32>(0.0, 0.0, 1.0));
    return vec4<f32>(shadeTissue(section, face, face, view, cut, 0.0, true), 1.0);
  }

  let fromOraMm = point.z - ORA_Z_MM;
  let pallor = (1.0 + PROCESS_TONE * (2.0 * processTone(around) - 1.0)) * (1.0 + PALLOR * (2.0 * blotch - 1.0))
    * (1.0 + BEAD_CONTRAST * (lobe - 0.5));
  let side = mix(VALLEY_ALBEDO, FLANK_ALBEDO, smoothstep(0.0, 0.35, stand));
  let processes = mix(side, CREST_ALBEDO * pallor, crest);
  let plana = mix(ORA_ALBEDO, PLANA_ALBEDO, smoothstep(0.0, ORA_BAND_MM, fromOraMm))
    * (1.0 - STRIA_DARKENING * stria * smoothstep(0.3, 1.0, fromOraMm));
  let light = mix(1.0, mix(VALLEY_LIGHT, 1.0, smoothstep(0.0, 0.25, stand)), plicata);
  let wet = smoothstep(0.0, VITREOUS_BASE_MM, fromOraMm);
  let albedo = select(VALLEY_ALBEDO, mix(plana, processes, plicata) * light, intoEye);
  let tissue = Tissue(albedo, mix(ROUGHNESS.x, ROUGHNESS.y, crest), WET_F0 * wet * light, 0.0, 0.0, vec3<f32>(0.0, 0.0, 1.0));
  return vec4<f32>(shadeTissue(point, normal, relief, view, tissue, spread, true), 1.0);
}
