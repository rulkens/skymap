// eye/light.wesl — the eye's light: analytic emitters, mirror-sharp at any distance and data in
// this file alone, or an HDR environment (a prefiltered cube and its SH irradiance, chosen per draw
// in `eye.envLight`). Radiance in linear relative units; eye frame, millimetres (+y up, +z out of
// the eye).

import package::eye::io::eye;
import package::lib::math::PI;
import package::lib::math::fadeBand;
import package::lib::util::raySphere;

// An upright rectangle facing the eye centre, its frame spelled out so no fragment rebuilds it.
struct WindowLight {
  centreMm: vec3<f32>,
  facing: vec3<f32>,
  right: vec3<f32>,
  upAxis: vec3<f32>,
  halfSizeMm: vec2<f32>,
  radiance: vec3<f32>,
};

// Where a ray meets a window's plane: (right, up) from its centre, and the distance there,
// negative when the ray never gets there.
struct WindowHit {
  offsetMm: vec2<f32>,
  reachMm: f32,
};

// SH irradiance split by band: the mean, the cosine (band 1) and the quadratic (band 2) term.
struct IrradianceBands {
  mean: vec3<f32>,
  cosine: vec3<f32>,
  quadratic: vec3<f32>,
};

// A window seen from a point: the unit direction to its centre and the solid angle it fills.
struct WindowSight {
  dir: vec3<f32>,
  solidAngle: f32,
};

// The light's dominant source as a disc: the unit direction to its centre, the cosine of its angular
// radius and, for the environment, its band-1 irradiance along `dir` (rgb).
struct KeyLight {
  dir: vec3<f32>,
  cosRadius: f32,
  alongIrradiance: vec3<f32>,
};

// Irradiance as the key light's share, which a shadow may dim, and the rest, which it may not.
struct IrradianceSplit {
  key: vec3<f32>,
  rest: vec3<f32>,
};

const EYE_CENTRE_MM = vec3<f32>(0.0, 0.0, -12.25);
const WORLD_UP = vec3<f32>(0.0, 1.0, 0.0);
// Key: a tall window up and to the left, about 2 m away.
const KEY_CENTRE_MM = vec3<f32>(-900.0, 700.0, 1900.0);
const KEY_FACING = normalize(EYE_CENTRE_MM - KEY_CENTRE_MM);
const KEY_RIGHT = normalize(cross(KEY_FACING, WORLD_UP));
// Fill: a smaller, cooler, dimmer one low on the right.
const FILL_CENTRE_MM = vec3<f32>(1300.0, -200.0, 1500.0);
const FILL_FACING = normalize(EYE_CENTRE_MM - FILL_CENTRE_MM);
const FILL_RIGHT = normalize(cross(FILL_FACING, WORLD_UP));
const WINDOWS = array<WindowLight, 2>(
  WindowLight(KEY_CENTRE_MM, KEY_FACING, KEY_RIGHT, cross(KEY_RIGHT, KEY_FACING),
    vec2<f32>(300.0, 450.0), vec3<f32>(40.0, 39.0, 37.0)),
  WindowLight(FILL_CENTRE_MM, FILL_FACING, FILL_RIGHT, cross(FILL_RIGHT, FILL_FACING),
    vec2<f32>(200.0, 280.0), vec3<f32>(7.0, 7.4, 8.0)),
);
// Window bars: a centre post and a transom above the middle, seen only in the sharp reflection.
const BAR_HALF_WIDTH_MM: f32 = 14.0;
const TRANSOM_HEIGHT_MM: f32 = 90.0;
const FRAME_RADIANCE = vec3<f32>(0.03, 0.028, 0.026);
const WINDOW_BOTTOM_GAIN: f32 = 0.6;
const LUMINANCE_WEIGHTS = vec3<f32>(0.2126, 0.7152, 0.0722);
// For a disc of light of angular radius a, its band-2 over its band-1 irradiance at its centre is
// (5/8) cos a: band 2 of the clamped cosine is pi/4 of radiance, band 1 2 pi/3 (Ramamoorthi and
// Hanrahan 2001), and the disc's Legendre integrals put cos a between them.
const DISC_BAND_RATIO: f32 = 0.625;
// Floors a luminance before it divides: an environment with no band 1 has no key to speak of.
const KEY_LUMINANCE_FLOOR: f32 = 1e-6;
// A ray this close to parallel with a window's plane (cosine) never reaches it.
const WINDOW_GRAZING_COS: f32 = 1e-4;
// A dim studio: what the dome adds is a faint sheen, never a second key. It turns from ground to
// sky over this range of a direction's y.
const SKY_RADIANCE = vec3<f32>(0.10, 0.11, 0.13);
const GROUND_RADIANCE = vec3<f32>(0.025, 0.022, 0.02);
const HORIZON_BLEND_Y = vec2<f32>(-0.3, 0.6);
// Edge blur of a mirror reflection, mm at the window: about 1 mrad, enough to keep it unaliased.
const MIRROR_BLUR_MM: f32 = 2.0;
// A glossy reflection's blur grows with the distance to the window, but not below this one.
const GLOSSY_MIN_REACH_MM: f32 = 1.0;
// How much of the baked occlusion a reflection takes (`specularOcclusion`) [M].
const SPECULAR_OCCLUSION_SHARE: f32 = 0.5;

// The sclera's light diffuses under its surface: Bashkatov 2009's coefficients (R G B at 620 /
// 540 / 460 nm, 1/cm; mirrored in growScleraVessels.py, parity test) give a diffusion length
// 1 / sqrt(3 mua (mua + mus')) of 1.35 / 0.80 / 0.42 mm, as an angle on the globe 0.11 / 0.066 /
// 0.034 rad: how far round the curve light carries past the terminator.
const SCLERA_REDUCED_SCATTERING = vec3<f32>(52.1, 63.6, 84.5);
const SCLERA_ABSORPTION = vec3<f32>(0.35, 0.81, 2.23);
const GLOBE_RADIUS_MM: f32 = 12.1;
const SCLERA_DIFFUSION_MM = 10.0 / sqrt(3.0 * SCLERA_ABSORPTION * (SCLERA_ABSORPTION + SCLERA_REDUCED_SCATTERING));
const SCLERA_DIFFUSION_ANGLE = SCLERA_DIFFUSION_MM / GLOBE_RADIUS_MM;
// The same diffusion smooths the vessel relief's shading: a 0.1 mm trunk under a blur of a
// diffusion length keeps about width / (width + length) of its slope, red least.
const RELIEF_TRUNK_MM: f32 = 0.1;
const SCLERA_RELIEF_SHADING = RELIEF_TRUNK_MM / (RELIEF_TRUNK_MM + SCLERA_DIFFUSION_MM);

// The inside light: a lamp the camera carries once it is inside the eye, as a fundus camera's
// ring light or an endoilluminator, since the room reaches the fundus only through the pupil. It
// fades in as the camera's z passes from the cornea's back to the pupil (`EYE_INSIDE_Z_FADE_BAND_MM`),
// and only within the globe's last mm (`EYE_INSIDE_GLOBE_FADE_BAND_MM`, from the eye centre):
// outside it is exactly zero. FadeBands, pinned by eyeFadeBands.parity.test.ts.
const INSIDE_Z_FADE_BAND_MM = vec2<f32>(-4.05, -0.5);
const INSIDE_GLOBE_FADE_BAND_MM = vec2<f32>(11.1, 12.1);
// Irradiance where the view's centre meets the fundus, white like a fundus camera's flash [M]. It
// is held there at any distance (an auto-exposing fundus camera): plain inverse square would blow
// the fovea out at 2 mm and leave it dim from mid-vitreous.
const HEADLAMP_IRRADIANCE: f32 = 12.0;
// Where the view's centre lands: the fundus's osculating sphere at its back pole
// (eyeRetinaEllipsoid.constants.ts: pole z -23.0, curvature 11.29² / 10.04 mm).
const FUNDUS_POLE_Z_MM: f32 = -23.0;
const FUNDUS_CURVATURE_MM: f32 = 12.7;
// Full out to 30° off the view axis (the 30° view's corners sit at 28°), gone by 55°.
const HEADLAMP_CONE_COS = vec2<f32>(cos(radians(55.0)), cos(radians(30.0)));
// A surface nearer than the view's centre is brighter by inverse square, up to this.
const HEADLAMP_MAX_GAIN: f32 = 4.0;
// The globe is an integrating sphere: sclera and choroid scatter the lamp's light back round it,
// so this share of it reaches a surface at any angle to the lamp, not by Lambert's cosine [S].
const HEADLAMP_FILL_SHARE: f32 = 0.6;

@group(0) @binding(5) var envCube: texture_cube<f32>;
@group(0) @binding(6) var envSampler: sampler;
// Mip m >= 1 is the environment blurred by a Gaussian lobe of ENV_SIGMA_MIP0 · 2^m radians; the
// floor only keeps log2 finite for a mirror (sigma 0).
const ENV_SIGMA_MIP0: f32 = 0.01;
const ENV_SIGMA_FLOOR: f32 = 1e-6;
const ENV_MIP_MAX: f32 = 8.0;

// The light is chosen per draw, so each branch on it below is uniform: a fragment pays for the
// windows or for the environment, never both.
fn envLit() -> bool {
  return eye.envLight.w > 0.5;
}

// The cube lookup for a direction: turned by -angle about +y, so the world turns by +angle.
fn envDirection(dir: vec3<f32>) -> vec3<f32> {
  let turn = eye.envLight.xy;
  return vec3<f32>(turn.x * dir.x - turn.y * dir.z, dir.y, turn.y * dir.x + turn.x * dir.z);
}

// The environment along `dir` blurred by a lobe of `sigma` radians; 0 is the mirror image. One read.
fn envRadiance(dir: vec3<f32>, sigma: f32) -> vec3<f32> {
  let mip = clamp(log2(max(sigma, ENV_SIGMA_FLOOR) / ENV_SIGMA_MIP0), 0.0, ENV_MIP_MAX);
  return textureSampleLevel(envCube, envSampler, envDirection(dir), mip).rgb * eye.envLight.z;
}

// The world direction of a cube lookup: `envDirection` inverted.
fn envWorldDirection(axis: vec3<f32>) -> vec3<f32> {
  let turn = eye.envLight.xy;
  return vec3<f32>(turn.x * axis.x + turn.y * axis.z, axis.y, turn.x * axis.z - turn.y * axis.x);
}

// The SH irradiance on a unit normal, band by band (`environmentIrradianceTerms`, already exposed).
fn envIrradianceBands(normal: vec3<f32>) -> IrradianceBands {
  return cubeIrradianceBands(envDirection(normal));
}

// `envIrradianceBands` on a unit direction in the cube's frame.
fn cubeIrradianceBands(axis: vec3<f32>) -> IrradianceBands {
  return IrradianceBands(eye.envIrradiance[0].rgb,
    eye.envIrradiance[1].rgb * axis.x + eye.envIrradiance[2].rgb * axis.y + eye.envIrradiance[3].rgb * axis.z,
    eye.envIrradiance[4].rgb * (axis.x * axis.y)
    + eye.envIrradiance[5].rgb * (axis.x * axis.z) + eye.envIrradiance[6].rgb * (axis.y * axis.z)
    + eye.envIrradiance[7].rgb * (3.0 * axis.z * axis.z - 1.0)
    + eye.envIrradiance[8].rgb * (axis.x * axis.x - axis.y * axis.y));
}

// Order-2 SH rings below zero opposite a sun, hence the floor.
fn envIrradiance(normal: vec3<f32>) -> vec3<f32> {
  let bands = envIrradianceBands(normal);
  return max(bands.mean + bands.cosine + bands.quadratic, vec3<f32>(0.0));
}

fn skyRadiance(dir: vec3<f32>) -> vec3<f32> {
  return mix(GROUND_RADIANCE, SKY_RADIANCE, smoothstep(HORIZON_BLEND_Y.x, HORIZON_BLEND_Y.y, dir.y));
}

// The dome's irradiance on a unit normal, as a hemisphere blend.
fn domeIrradiance(normal: vec3<f32>) -> vec3<f32> {
  return PI * mix(GROUND_RADIANCE, SKY_RADIANCE, 0.5 + 0.5 * normal.y);
}

// The unoccluded share of a vertex's ambient light (blender/ambient_occlusion.py; the varying's x
// without the muscles, y with them, picked by io.wesl `cutEdge.w`). An `occlusion` argument below is
// this share: it dims the environment, or the windows' dome, never a window's direct light; 1 is none.
fn ambientOcclusion(occlusion: vec2<f32>) -> f32 {
  return mix(occlusion.x, occlusion.y, eye.cutEdge.w);
}

// A reflection looks one way where the bake averages the hemisphere: it keeps this share [M].
fn specularOcclusion(occlusion: f32) -> f32 {
  return mix(1.0, occlusion, SPECULAR_OCCLUSION_SHARE);
}

// Irradiance under a surface that carries light `angle` radians round its curve per channel (its
// diffusion length over its radius of curvature), keeping `reliefShare` of the relief's shading
// per channel. A Gaussian of that width on the sphere scales SH band l by exp(-l (l + 1) angle² / 2)
// (The Order: 1886, SIGGRAPH 2013): the mean light stays, the terminator softens. The windows take
// the wrap whose band-1 scale matches, 2 (1 - band 1 scale) for small angles, over (1 + wrap) so
// the wrap adds no light; the dome is band 1 only.
fn scatteredIrradiance(
  point: vec3<f32>, normal: vec3<f32>, relief: vec3<f32>, angle: vec3<f32>, reliefShare: vec3<f32>,
  occlusion: f32,
) -> vec3<f32> {
  let bandOne = exp(-angle * angle);
  if (envLit()) {
    let even = envIrradianceBands(normal);
    let bumped = envIrradianceBands(relief);
    return occlusion * max(even.mean + bandOne * mix(even.cosine, bumped.cosine, reliefShare)
      + bandOne * bandOne * bandOne * mix(even.quadratic, bumped.quadratic, reliefShare), vec3<f32>(0.0));
  }
  let wrap = 2.0 * (1.0 - bandOne);
  let up = 0.5 + 0.5 * bandOne * mix(vec3<f32>(normal.y), vec3<f32>(relief.y), reliefShare);
  let windows = mix(windowIrradiance(WINDOWS[0], point, normal, wrap) + windowIrradiance(WINDOWS[1], point, normal, wrap),
    windowIrradiance(WINDOWS[0], point, relief, wrap) + windowIrradiance(WINDOWS[1], point, relief, wrap), reliefShare);
  return occlusion * PI * mix(GROUND_RADIANCE, SKY_RADIANCE, up) + windows / (1.0 + wrap);
}

// A box of half-width `halfWidth` blurred by a box of half-width `blur`: exact, so a blur wider than
// the window dims the peak instead of widening it at full brightness.
fn blurredBox(offset: f32, halfWidth: f32, blur: f32) -> f32 {
  return min(clamp((halfWidth + blur - abs(offset)) / (2.0 * blur), 0.0, 1.0), min(1.0, halfWidth / blur));
}

fn windowHit(win: WindowLight, origin: vec3<f32>, dir: vec3<f32>) -> WindowHit {
  let approach = dot(dir, win.facing);
  let reach = select(-1.0, dot(win.centreMm - origin, win.facing) / approach, approach < -WINDOW_GRAZING_COS);
  let offset = origin + dir * max(reach, 0.0) - win.centreMm;
  return WindowHit(vec2<f32>(dot(offset, win.right), dot(offset, win.upAxis)), reach);
}

// How much of the window a ray that met its plane at `hit` sees, under a blur of `blur` mm.
fn windowCover(win: WindowLight, hit: WindowHit, blur: f32) -> f32 {
  return select(0.0, blurredBox(hit.offsetMm.x, win.halfSizeMm.x, blur)
    * blurredBox(hit.offsetMm.y, win.halfSizeMm.y, blur), hit.reachMm > 0.0);
}

// One window as a mirror at `origin` sees it along `dir`, over what lies behind it (`behind`).
fn mirroredWindow(win: WindowLight, origin: vec3<f32>, dir: vec3<f32>, behind: vec3<f32>) -> vec3<f32> {
  let hit = windowHit(win, origin, dir);
  let cover = windowCover(win, hit, MIRROR_BLUR_MM);
  let glass = (1.0 - blurredBox(hit.offsetMm.x, BAR_HALF_WIDTH_MM, MIRROR_BLUR_MM))
    * (1.0 - blurredBox(hit.offsetMm.y - TRANSOM_HEIGHT_MM, BAR_HALF_WIDTH_MM, MIRROR_BLUR_MM));
  // Brighter sky at the top of the pane, darker land at the bottom; averages to `win.radiance`.
  let skyward = mix(WINDOW_BOTTOM_GAIN, 2.0 - WINDOW_BOTTOM_GAIN, clamp(0.5 + 0.5 * hit.offsetMm.y / win.halfSizeMm.y, 0.0, 1.0));
  return mix(behind, mix(FRAME_RADIANCE, win.radiance * skyward, glass), cover);
}

// One window's added radiance in a reflection blurred by `roughness` radians; bars lost in the blur.
fn glossyWindow(win: WindowLight, origin: vec3<f32>, dir: vec3<f32>, roughness: f32, sky: vec3<f32>) -> vec3<f32> {
  let hit = windowHit(win, origin, dir);
  return (win.radiance - sky) * windowCover(win, hit, roughness * max(hit.reachMm, GLOSSY_MIN_REACH_MM));
}

fn windowSight(win: WindowLight, point: vec3<f32>) -> WindowSight {
  let toWindow = win.centreMm - point;
  let reach = length(toWindow);
  let dir = toWindow / reach;
  return WindowSight(dir, 4.0 * win.halfSizeMm.x * win.halfSizeMm.y * max(-dot(dir, win.facing), 0.0) / (reach * reach));
}

// One window's irradiance as a small source of its solid angle. `wrap` (per channel) softens
// the terminator; the cubic 2x^2 - x^3 meets zero with zero slope, where a plain clamp leaves a
// visible kink (and is cheaper than a per-channel pow).
fn windowIrradiance(win: WindowLight, point: vec3<f32>, normal: vec3<f32>, wrap: vec3<f32>) -> vec3<f32> {
  let sight = windowSight(win, point);
  let lit = clamp((vec3<f32>(dot(normal, sight.dir)) + wrap) / (vec3<f32>(1.0) + wrap), vec3<f32>(0.0), vec3<f32>(1.0));
  return win.radiance * sight.solidAngle * lit * lit * (vec3<f32>(2.0) - lit);
}

// The clamped cosine convolved along the surface with a Laplace kernel whose scale `angle` is
// the diffusion length in radians. Near the terminator the cosine is the angle x past it, and
// there the convolution of max(x, 0) is exactly max(x, 0) + angle / 2 * exp(-|x| / angle): light
// carried across the terminator, none added. Away from it the tail vanishes: plain Lambert.
fn scatteredCosine(cosine: vec3<f32>, angle: vec3<f32>) -> vec3<f32> {
  return max(cosine, vec3<f32>(0.0)) + 0.5 * angle * exp(-abs(cosine) / angle);
}

// One window on the sclera: per channel, the cosine on a normal between the smooth one and the
// vessel relief's, the relief kept in proportion to how little that channel diffuses.
fn scleraWindow(win: WindowLight, point: vec3<f32>, normal: vec3<f32>, relief: vec3<f32>) -> vec3<f32> {
  let sight = windowSight(win, point);
  let cosine = mix(vec3<f32>(dot(normal, sight.dir)), vec3<f32>(dot(relief, sight.dir)), SCLERA_RELIEF_SHADING);
  return win.radiance * sight.solidAngle * scatteredCosine(cosine, SCLERA_DIFFUSION_ANGLE);
}

// The sums below name each window at a constant index, so the compiler folds each window's
// frame; a new window adds one term to each.
fn mirrorRadiance(origin: vec3<f32>, dir: vec3<f32>) -> vec3<f32> {
  if (envLit()) {
    return envRadiance(dir, 0.0);
  }
  let pastFirst = mirroredWindow(WINDOWS[0], origin, dir, skyRadiance(dir));
  return mirroredWindow(WINDOWS[1], origin, dir, pastFirst);
}

fn glossyRadiance(origin: vec3<f32>, dir: vec3<f32>, roughness: f32) -> vec3<f32> {
  return occludedGlossyRadiance(origin, dir, roughness, 1.0);
}

fn occludedGlossyRadiance(origin: vec3<f32>, dir: vec3<f32>, roughness: f32, occlusion: f32) -> vec3<f32> {
  let specular = specularOcclusion(occlusion);
  if (envLit()) {
    return specular * envRadiance(dir, roughness);
  }
  let sky = specular * skyRadiance(dir);
  return sky + glossyWindow(WINDOWS[0], origin, dir, roughness, sky)
    + glossyWindow(WINDOWS[1], origin, dir, roughness, sky);
}

fn diffuseIrradiance(point: vec3<f32>, normal: vec3<f32>) -> vec3<f32> {
  return occludedIrradiance(point, normal, vec3<f32>(0.0), 1.0);
}

fn occludedIrradiance(point: vec3<f32>, normal: vec3<f32>, wrap: vec3<f32>, occlusion: f32) -> vec3<f32> {
  if (envLit()) {
    return occlusion * envIrradiance(normal);
  }
  return occlusion * domeIrradiance(normal) + windowIrradiance(WINDOWS[0], point, normal, wrap)
    + windowIrradiance(WINDOWS[1], point, normal, wrap);
}

// The light's dominant source seen from `point`. Of the windows, the key, as a disc of its solid
// angle. Of the environment, the disc that with an even sky matches its first three SH bands: band
// 1's luminance axis is the direction, band 2 along it over band 1 the disc's size, widened where
// the disc's mean, E1 / (1 + cos a), would exceed the whole's and leave the sky below zero.
fn keyLight(point: vec3<f32>) -> KeyLight {
  if (envLit()) {
    let lum = LUMINANCE_WEIGHTS;
    let axis = vec3<f32>(dot(eye.envIrradiance[1].rgb, lum), dot(eye.envIrradiance[2].rgb, lum),
      dot(eye.envIrradiance[3].rgb, lum));
    let strength = max(length(axis), KEY_LUMINANCE_FLOOR);
    let along = axis / strength;
    let bands = cubeIrradianceBands(along);
    let mean = max(dot(bands.mean, lum), KEY_LUMINANCE_FLOOR);
    let cosRadius = clamp(max(dot(bands.quadratic, lum) / (DISC_BAND_RATIO * strength), strength / mean - 1.0), 0.0, 1.0);
    return KeyLight(envWorldDirection(along), cosRadius, bands.cosine);
  }
  let sight = windowSight(WINDOWS[0], point);
  return KeyLight(sight.dir, cos(sqrt(sight.solidAngle / PI)), vec3<f32>(0.0));
}

// `diffuseIrradiance`, split into the key light's share (`keyLight`) and the rest. Of the windows the
// key is the key window; the fill and the dome are the rest. Of the environment the key is the
// disc's own SH irradiance (its mean E1 / (1 + cos a), band 1, band 2 along it), kept under the
// whole; the rest is the even sky and what the disc does not explain.
fn splitIrradiance(point: vec3<f32>, normal: vec3<f32>, wrap: vec3<f32>) -> IrradianceSplit {
  if (envLit()) {
    let total = envIrradiance(normal);
    let key = keyLight(point);
    let along = dot(normal, key.dir);
    let shape = 1.0 / (1.0 + key.cosRadius) + along + DISC_BAND_RATIO * key.cosRadius * (1.5 * along * along - 0.5);
    let share = clamp(key.alongIrradiance * shape, vec3<f32>(0.0), total);
    return IrradianceSplit(share, total - share);
  }
  return IrradianceSplit(windowIrradiance(WINDOWS[0], point, normal, wrap),
    domeIrradiance(normal) + windowIrradiance(WINDOWS[1], point, normal, wrap));
}

// How far the camera is inside the eye, 0 to 1 (the inside light's fade).
fn insideShare() -> f32 {
  let camera = eye.cameraPosMm;
  return fadeBand(INSIDE_Z_FADE_BAND_MM, camera.z)
    * fadeBand(INSIDE_GLOBE_FADE_BAND_MM, distance(camera, EYE_CENTRE_MM));
}

// The inside light's irradiance on a unit normal at `point`: a soft cone round the view axis from
// the camera, inverse square relative to the view's centre, Lambert's cosine but for its fill
// share. Zero outside the eye.
fn headlampIrradiance(point: vec3<f32>, normal: vec3<f32>) -> vec3<f32> {
  return headlampIrradianceOn(point, normal, vec3<f32>(0.0, 0.0, FUNDUS_POLE_Z_MM + FUNDUS_CURVATURE_MM), FUNDUS_CURVATURE_MM);
}

// `headlampIrradiance` held where the view's centre meets the caller's sphere (centre, radius mm)
// rather than the fundus's: a surface lying deeper, whose own sphere the camera stays inside when
// it has passed the fundus's and no longer sees it ahead (centre distance 0, so no light at all).
fn headlampIrradianceOn(point: vec3<f32>, normal: vec3<f32>, keyCentre: vec3<f32>, keyRadiusMm: f32) -> vec3<f32> {
  let share = insideShare();
  if (share <= 0.0) {
    return vec3<f32>(0.0);
  }
  // Clip w is the depth along the view, so viewProj's w row is the camera's forward axis.
  let forward = normalize(vec3<f32>(eye.viewProj[0].w, eye.viewProj[1].w, eye.viewProj[2].w));
  let centreMm = max(raySphere(eye.cameraPosMm, forward, keyCentre, keyRadiusMm).y, 0.0);
  let toLamp = eye.cameraPosMm - point;
  let reachSq = max(dot(toLamp, toLamp), 1e-8);
  let toLampDir = toLamp * inverseSqrt(reachSq);
  let cone = smoothstep(HEADLAMP_CONE_COS.x, HEADLAMP_CONE_COS.y, -dot(toLampDir, forward));
  let gain = min(centreMm * centreMm / reachSq, HEADLAMP_MAX_GAIN);
  let facing = mix(max(dot(normal, toLampDir), 0.0), 1.0, HEADLAMP_FILL_SHARE);
  return vec3<f32>(share * HEADLAMP_IRRADIANCE * cone * gain * facing);
}

fn scleraDiffuse(
  point: vec3<f32>, normal: vec3<f32>, relief: vec3<f32>, albedo: vec3<f32>, occlusion: f32,
) -> vec3<f32> {
  // SH irradiance is a cosine lobe over the whole sky, already wider than the diffusion length:
  // the scattered terminator has nothing left to soften. The relief keeps its share per channel.
  if (envLit()) {
    return occlusion * albedo / PI * mix(envIrradiance(normal), envIrradiance(relief), SCLERA_RELIEF_SHADING);
  }
  return albedo / PI * (occlusion * domeIrradiance(normal)
    + scleraWindow(WINDOWS[0], point, normal, relief) + scleraWindow(WINDOWS[1], point, normal, relief));
}
