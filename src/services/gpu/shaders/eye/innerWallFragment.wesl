// eye/innerWallFragment.wesl — the back faces a cut opens to view, drawn only while a cut is active
// (`createEyeRenderer`): a dark matte placeholder for the inner surfaces later sub-layers bring,
// under the same diffuse light, its normal turned to face the inside. The cornea is clear from
// either side, so across the limbus (corneaShell.wesl) the wall grades into its glass seen from
// within. Two pipelines (`CLEAR_PASS`): the opaque one draws the wall past the limbus; the blended
// one, before the lens, the rest, as the section's glass (cutFaceFragment.wesl): both faces' mirror
// into the eye (the room only through the cut) over the faint scatter of the stroma's chord. The
// nerve's and the annulus' walls fade with their outsides (clip.wesl `nerveEndMm`); the muscles
// draw their own (muscleWallFragment.wesl).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::innerWallRadiance;
import package::eye::clip::nerveEndMm;
import package::eye::corneaShell::CORNEA;
import package::eye::corneaShell::CORNEA_SCATTER_PER_MM;
import package::eye::corneaShell::corneaPathMm;
import package::eye::corneaShell::limbusGrade;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::lensBody::LENS_ROUGHNESS;
import package::eye::optics::CORNEA_INDEX;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::eye::tissue::Tissue;
import package::eye::tissue::schlick;
import package::eye::tissue::shadeTissue;
import package::eye::tissueStructure::NOMINAL_THICKNESS_MM;
import package::eye::tissueStructure::TISSUE_SURFACE;

// Set per pipeline: the clear pass, or the wall's.
override CLEAR_PASS: bool = false;
// The nerve's cut end (`nerveEndConstants`), eye mm.
override NERVE_CUT_X: f32 = 0.0;
override NERVE_CUT_Y: f32 = 0.0;
override NERVE_CUT_Z: f32 = -40.0;
// The cornea's section look (EYE_TISSUES), the colour its scatter takes.
override CORNEA_SCATTER_R: f32;
override CORNEA_SCATTER_G: f32;
override CORNEA_SCATTER_B: f32;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  let nerveEnd = nerveEndMm(in.positionMm, vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z));
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(nerveEnd, in.clip.xy)) {
    discard;
  }
  let normal = cutBevel(in.positionMm, -normalize(in.normal));
  let spread = length(fwidth(normal));
  let limbus = limbusGrade(in.positionMm);
  if ((limbus < 1.0) != CLEAR_PASS) {
    discard;
  }
  let wall = innerWallRadiance(in.positionMm, normal);
  if (!CLEAR_PASS) {
    return vec4<f32>(wall, 1.0);
  }

  // The mesh is the front face; seen from within, the ray crossed the stroma just before it. The
  // two faces are near parallel: one angle for both, the tear film's mirror as the tissue's film.
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let cosine = max(dot(-view, normal), 0.0);
  let surface = TISSUE_SURFACE[CORNEA];
  let crossing = refract(view, normal, 1.0 / CORNEA_INDEX);
  let pathMm = corneaPathMm(in.positionMm, -crossing, 0.0, NOMINAL_THICKNESS_MM[CORNEA]);
  let cover = 1.0 - exp(-CORNEA_SCATTER_PER_MM * pathMm);
  let scatter = vec3<f32>(CORNEA_SCATTER_R, CORNEA_SCATTER_G, CORNEA_SCATTER_B);
  let glass = Tissue(scatter * cover, LENS_ROUGHNESS, surface.y, 1.0, 0.0, normal);
  let radiance = shadeTissue(in.positionMm, normal, normal, view, glass, spread, true);
  // What reaches the eye from beyond: past both mirrors and the scatter.
  let through = (1.0 - cover) * (1.0 - schlick(surface.y, cosine)) * (1.0 - fresnelDielectric(cosine, TEAR_INDEX));
  return mix(vec4<f32>(radiance, 1.0 - through), vec4<f32>(wall, 1.0), limbus);
}
