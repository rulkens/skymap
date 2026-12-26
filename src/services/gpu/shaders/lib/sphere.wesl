// lib/sphere.wesl — shared sphere uniform layouts + local-to-clip helper.
//
// The CPU writes each struct through `writeUniforms` over the layout computed from
// this file (`npm run wesl-types` after a field change). A vec3 is 16-byte aligned,
// so its 4-byte tail is filled with a REAL field where one is declared.

struct SphereUniforms {
  mvp: mat4x4<f32>,
};

// ── TintedSphereUniforms ─────────────────────────────────────────────
//
// Star renderer. A second struct rather than a colour field on SphereUniforms:
// Earth binds a 64-byte buffer, and iOS rejects a struct larger than its 80-byte
// buffer, so a new field must never grow this past 80.

struct TintedSphereUniforms {
  mvp: mat4x4<f32>,
  tint: vec3<f32>,
  opacity: f32,
};

// ── TexturedBodyUniforms ─────────────────────────────────────────────
//
// `ringOuterRatio == 0` means "no ring" and short-circuits the ring-shadow branch;
// both ratios are in planet-radius units. `limbStrength == 0` is the Minnaert
// identity. `camPosLocal` is in the body's local frame (same as `sunDirLocal`) for
// the view-dependent Minnaert mu. `camAltitudeSq` and `vpCamRelLocal` are the
// contact-range depth pair, see `lib/analyticSphere.wesl`'s depth section.

struct TexturedBodyUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  sunAngularRadiusRad: f32,
  ringInnerRatio: f32,
  ringOuterRatio: f32,
  limbStrength: f32,
  limbExponent: f32,
  camPosLocal: vec3<f32>,
  camAltitudeSq: f32,
  vpCamRelLocal: mat4x4<f32>,
  horizonRect: vec4<f32>,
};

// ── RingUniforms ─────────────────────────────────────────────────────
//
// The annulus is authored at unit OUTER radius, so in mesh frame the planet is a
// sphere of `planetRadiusRatio`; dividing a ring point by it lands in BODY-radius
// units (planet = unit sphere), the frame of the planet-on-ring shadow test.
// `camPosLocal` is in that same frame and gates the albedo floor: a ring point in
// FRONT of the planet's disc keeps its lit brightness. `innerRatio` punches the
// hole per draw and normalizes the strip u, so one geometry serves any ring.

struct RingUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  planetRadiusRatio: f32,
  camPosLocal: vec3<f32>,
  innerRatio: f32,
};

// ── EarthSurfaceUniforms ─────────────────────────────────────────────
//
// `camPosLocal` is needed for view-dependent GGX specular (the ocean glint).
// `ambientLight` and `oceanRoughness` are the user-tunable Earth-scoped overrides
// of the `AMBIENT` const in `lib/bodyLighting.wesl` and `OCEAN_ROUGHNESS` in
// `lib/pbr.wesl`; the fragment reads the uniform, not the const.
// `cloudShellRadius` is the unit-sphere radius of the shell the surface shadow
// fragment intersects.

struct EarthSurfaceUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  roughnessBase: f32,
  camPosLocal: vec3<f32>,
  f0: f32,
  sunIrradiance: f32,
  cloudShadowStrength: f32,
  cloudShellRadius: f32,
  ambientLight: f32,
  oceanRoughness: f32,
  sunAngularRadiusRad: f32,
  _pad1: f32,
  _pad2: f32,
  horizonRect: vec4<f32>,
};

// ── CloudShellUniforms ───────────────────────────────────────────────
//
// `sunIrradiance` is the SAME value the surface scales its direct term by
// (`EARTH_SURFACE_PARAMS.sunIrradiance`), not a second constant: unscaled, the
// shell topped out at raw Lambert (~1) over a ground scaled ~3x, so cloud rendered
// dimmer than ground. The fragment scales only the DIRECT term, leaving the
// ambient floor (and so the night side) untouched. `ambientLight` is likewise
// `EARTH_SURFACE_PARAMS.ambientLight`, so the deck dims in lockstep with the
// ground. `cloudOpacity` comes from `CLOUD_SHELL_PARAMS.opacity`.

struct CloudShellUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  cloudOpacity: f32,
  sunIrradiance: f32,
  ambientLight: f32,
  _pad1: f32,
  _pad2: f32,
};

// ── AtmosphereUniforms ───────────────────────────────────────────────
//
// The proxy sphere is scaled by `composeBodyMvp` to the ATMOSPHERE-TOP radius, so
// in mesh-local frame the top is the UNIT sphere (implicit, no field) and the
// ground sphere has radius `bottomRadius`; normalized altitude is
// `h = (r_local - bottomRadius) / (1 - bottomRadius)`. `camPosLocal` is in
// atmosphere-top units. `invMvp` is the f64-computed inverse of `mvp` (narrowed at
// upload), used by the froxel bake and apply to unproject a screen position into
// the shell's local frame; it is packed for every body, inside or outside. The
// ring ratios are in atmosphere-top units; `ringOuterRatio == 0` is the no-ring
// sentinel.

struct AtmosphereUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  bottomRadius: f32,
  camPosLocal: vec3<f32>,
  daylight: f32,
  exposure: f32,
  ringInnerRatio: f32,
  ringOuterRatio: f32,
  froxelSliceKm: f32,
  invMvp: mat4x4<f32>,
};

// WESL has no global state, so `mvp` is a parameter (as `worldToClip` in
// `lib/camera.wesl`), keeping this portable to any binding layout.
fn clip_from_local(mvp: mat4x4<f32>, localPos: vec3<f32>) -> vec4<f32> {
  return mvp * vec4<f32>(localPos, 1.0);
}
