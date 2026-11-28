// eye/pulleyFragment.wesl — the trochlea and the annulus of Zinn: dense fibrous connective tissue
// and fibrocartilage, pale and slightly glossy. The file gives them no uv, so their fibres are
// streaks of noise in position, all one way: both are a few mm across and seldom seen up close.
// The annulus rings the nerve's cut end, where the muscles end too: it fades with the nerve
// (clip.wesl `nerveEndMm`); the trochlea lies far before that plane and stays.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::nerveEndMm;
import package::eye::io::eye;
import package::eye::io::EyeOccludedVertexOut;
import package::eye::light::ambientOcclusion;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::occludedTissueRadiance;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;

// Linear albedo, a little greyer than tendon [M].
const PULLEY_ALBEDO = vec3<f32>(0.58, 0.55, 0.49);
// Lobe (rad), F0, film, anisotropy: a tight lobe and a wet film [M].
const PULLEY_SURFACE = vec4<f32>(0.14, 0.03, 0.4, 0.0);
// Streaks ~0.1 mm across and ~1 mm long [M], along an arbitrary fixed axis.
const STREAK_ACROSS_MM: f32 = 0.1;
const STREAK_ALONG_MM: f32 = 1.0;
const STREAK_AXIS = vec3<f32>(0.6, 0.0, 0.8);
const STREAK_SIDE = vec3<f32>(0.0, 1.0, 0.0);
const STREAK_RELIEF_MM: f32 = 0.006;
// A non-repeating noise: its period lies far past the part.
const NO_PERIOD: f32 = 65536.0;
// The nerve's cut end (`nerveEndConstants`), eye mm.
override NERVE_CUT_X: f32 = 0.0;
override NERVE_CUT_Y: f32 = 0.0;
override NERVE_CUT_Z: f32 = -40.0;

@fragment
fn fs(in: EyeOccludedVertexOut) -> @location(0) vec4<f32> {
  let nerveEnd = nerveEndMm(in.positionMm, vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z));
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(nerveEnd, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let normal = cutBevel(point, normalize(in.normal));
  let view = normalize(point - eye.cameraPosMm);
  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));
  let fade = detailFade(STREAK_ACROSS_MM, footprintMm);
  let streak = valueNoise(vec2<f32>(dot(point, STREAK_SIDE) / STREAK_ACROSS_MM, dot(point, STREAK_AXIS) / STREAK_ALONG_MM), NO_PERIOD);
  let relief = tissueRelief(point, normal, STREAK_RELIEF_MM * streak * fade);
  let tissue = Tissue(PULLEY_ALBEDO * (1.0 - 0.1 * streak * fade), PULLEY_SURFACE.x, PULLEY_SURFACE.y, PULLEY_SURFACE.z, PULLEY_SURFACE.w, normal);
  let radiance = occludedTissueRadiance(point, normal, relief, view, tissue, length(fwidth(relief)),
    ambientOcclusion(in.occlusion));
  return vec4<f32>(radiance, 1.0);
}
