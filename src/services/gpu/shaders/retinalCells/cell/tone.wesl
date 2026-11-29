// retinalCells/cell/tone.wesl — a vertex's tone on top of its part's picked colour, in OKLab (Ottosson
// 2020): `tone.xyz` in [-1, 1] shifts lightness, scales chroma and turns hue, one value per piece
// or a slow drift (cellVertexTone.ts); `tone.w` in [0, 1] is the nearness of an annotated synapse,
// a darker, richer patch. The largest jitter is ΔE_ok ~0.045, under half the gap between any two
// parts that touch (surface study). An all-zero tone (the nucleus) returns the colour untouched.

const LIGHTNESS_JITTER: f32 = 0.035;
const CHROMA_JITTER: f32 = 0.15;
const HUE_JITTER_RAD: f32 = 0.10471976;
// At a synapse's centre: lightness down this much, chroma up by this share [M].
const SYNAPSE_DARKENING: f32 = 0.14;
const SYNAPSE_CHROMA: f32 = 0.4;

// Rows as columns, so `v * M` is the row matrix times v.
const LMS_OF_LINEAR = mat3x3<f32>(
  vec3<f32>(0.4122214708, 0.5363325363, 0.0514459929),
  vec3<f32>(0.2119034982, 0.6806995451, 0.1073969566),
  vec3<f32>(0.0883024619, 0.2817188376, 0.6299787005));
const LAB_OF_LMS = mat3x3<f32>(
  vec3<f32>(0.2104542553, 0.7936177850, -0.0040720468),
  vec3<f32>(1.9779984951, -2.4285922050, 0.4505937099),
  vec3<f32>(0.0259040371, 0.7827717662, -0.8086757660));
const LMS_OF_LAB = mat3x3<f32>(
  vec3<f32>(1.0, 0.3963377774, 0.2158037573),
  vec3<f32>(1.0, -0.1055613458, -0.0638541728),
  vec3<f32>(1.0, -0.0894841775, -1.2914855480));
const LINEAR_OF_LMS = mat3x3<f32>(
  vec3<f32>(4.0767416621, -3.3077115913, 0.2309699292),
  vec3<f32>(-1.2684380046, 2.6097574011, -0.3413193965),
  vec3<f32>(-0.0041960863, -0.7034186147, 1.7076147010));

fn tonedAlbedo(base: vec3<f32>, tone: vec4<f32>) -> vec3<f32> {
  if (all(tone == vec4<f32>(0.0))) {
    return base;
  }
  let lab = pow(max(base, vec3<f32>(0.0)) * LMS_OF_LINEAR, vec3<f32>(1.0 / 3.0)) * LAB_OF_LMS;
  let turn = HUE_JITTER_RAD * tone.z;
  let chroma = (1.0 + CHROMA_JITTER * tone.y) * (1.0 + SYNAPSE_CHROMA * tone.w);
  let opponent = chroma * vec2<f32>(
    cos(turn) * lab.y - sin(turn) * lab.z,
    sin(turn) * lab.y + cos(turn) * lab.z);
  let lightness = lab.x + LIGHTNESS_JITTER * tone.x - SYNAPSE_DARKENING * tone.w;
  let lms = vec3<f32>(lightness, opponent) * LMS_OF_LAB;
  return max((lms * lms * lms) * LINEAR_OF_LMS, vec3<f32>(0.0));
}
