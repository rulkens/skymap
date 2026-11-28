// eye/irisBackFragment.wesl — the iris mesh's back (vertexIris.wesl): the posterior pigment
// epithelium, near-black brown and velvety, meeting the front's photo where the iris mesh's front
// part ends round the pupil margin's roll. Its folds are relief over the tissue's rest position
// (`irisRestRadius`), so they stretch with the pupil as the front's photo does: coarse radial
// structural folds over the whole back, fine radial contraction folds and circular furrows near
// the pupil, each fading before it aliases. No texture reads; one remap lookup (a uniform read), 5 hashes.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::optics::PUPIL_RADIUS_REST_MM;
import package::eye::optics::irisRestRadius;
import package::eye::optics::rollJoinRadius;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::shadeTissue;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;
import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// Structural folds of Schwalbe [S: name]: radial, ~70 round the back [S: the brief's 70-80, the
// ciliary processes' count, ciliaryFragment.wesl], 0.05 mm high [M], each a little different [M],
// from this far out of the margin (rest mm) to the root [M].
const STRUCTURAL_FOLDS: f32 = 70.0;
const STRUCTURAL_HEIGHT_MM: f32 = 0.05;
const STRUCTURAL_SPREAD: f32 = 0.5;
const STRUCTURAL_START_MM = vec2<f32>(0.4, 1.2);
// The folds wander sideways by up to this share of their pitch, over noise cells of this many
// round the ring and this long radially [M].
const WANDER: f32 = 0.15;
const WANDER_CELLS: f32 = 24.0;
const WANDER_CELL_MM: f32 = 1.2;
// Radial contraction folds of Schwalbe [S: name]: fine, in the pupillary portion [S], four to a
// structural fold [M], 0.015 mm high [M], fading out over this rest-mm span past the margin [M].
const CONTRACTION_FOLDS: f32 = 280.0;
const CONTRACTION_HEIGHT_MM: f32 = 0.015;
const CONTRACTION_END_MM = vec2<f32>(0.5, 1.2);
// Circular contraction furrows [S: name]: rings 0.2 mm apart [M], 0.02 mm deep [M], within this
// rest-mm span of the margin [M].
const FURROW_PITCH_MM: f32 = 0.2;
const FURROW_DEPTH_MM: f32 = 0.02;
const FURROW_SPAN_MM = vec4<f32>(0.15, 0.3, 0.8, 1.2);
// The posterior pigment epithelium's near-black brown [M]. Crests catch a little more light through
// the thin pigment [M]; the velvet is a broad lobe with no film, which would gloss it [M].
const PIGMENT_EPITHELIUM_ALBEDO = vec3<f32>(0.03, 0.018, 0.012);
const CREST_LIFT: f32 = 0.8;
const PIGMENT_ROUGHNESS: f32 = 0.5;
const PIGMENT_F0: f32 = 0.03;

// One rounded crest per unit of `position`, creased where two meet: 1 on a crest, 0 in a crease.
fn crest(position: f32) -> f32 {
  let across = 2.0 * fract(position) - 1.0;
  return 1.0 - across * across;
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  let restMm = irisRestRadius(length(point.xy)).radiusMm;
  let fromMarginMm = restMm - PUPIL_RADIUS_REST_MM;
  let turn = atan2(point.y, point.x) / TAU + 0.5;
  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));

  let wander = WANDER * (2.0 * valueNoise(vec2<f32>(turn * WANDER_CELLS, fromMarginMm / WANDER_CELL_MM), WANDER_CELLS) - 1.0);
  let structuralAt = turn * STRUCTURAL_FOLDS + wander;
  let fold = floor(structuralAt);
  let foldHeight = 1.0 + STRUCTURAL_SPREAD * (2.0 * hash21Hq(vec2<f32>(fold - STRUCTURAL_FOLDS * floor(fold / STRUCTURAL_FOLDS), 11.0)) - 1.0);
  let structural = crest(structuralAt) * foldHeight
    * smoothstep(STRUCTURAL_START_MM.x, STRUCTURAL_START_MM.y, fromMarginMm)
    * detailFade(TAU * restMm / STRUCTURAL_FOLDS, footprintMm);
  // The margin's roll stays plain: the folds start past its join, a join's span further out.
  let rollSpanMm = rollJoinRadius() - eye.pupil.x;
  let contraction = crest(turn * CONTRACTION_FOLDS + 4.0 * wander)
    * smoothstep(rollSpanMm, 2.0 * rollSpanMm, fromMarginMm)
    * (1.0 - smoothstep(CONTRACTION_END_MM.x, CONTRACTION_END_MM.y, fromMarginMm))
    * detailFade(TAU * restMm / CONTRACTION_FOLDS, footprintMm);
  let furrow = (1.0 - crest(fromMarginMm / FURROW_PITCH_MM))
    * smoothstep(FURROW_SPAN_MM.x, FURROW_SPAN_MM.y, fromMarginMm)
    * (1.0 - smoothstep(FURROW_SPAN_MM.z, FURROW_SPAN_MM.w, fromMarginMm))
    * detailFade(FURROW_PITCH_MM, footprintMm);
  let heightMm = STRUCTURAL_HEIGHT_MM * structural + CONTRACTION_HEIGHT_MM * contraction - FURROW_DEPTH_MM * furrow;
  let relief = tissueRelief(point, normal, heightMm);

  let albedo = PIGMENT_EPITHELIUM_ALBEDO * (1.0 + CREST_LIFT * saturate(heightMm / STRUCTURAL_HEIGHT_MM));
  let tissue = Tissue(albedo, PIGMENT_ROUGHNESS, PIGMENT_F0, 0.0, 0.0, normal);
  // Inside the globe: its lobe sees the room only through the cut, not the windows through the wall.
  return vec4<f32>(shadeTissue(point, normal, relief, view, tissue, length(fwidth(relief)), true), 1.0);
}
