// meshBody/io.wesl — uniform + inter-stage declarations for the lit triangle-mesh body
// renderer.
//
// FRAME CONTRACT: 'camPosLocal' (metres, relative to this body's centre) and
// 'sunDirLocal' are both in the HOST body's fixed axes -- the axes the vertex
// stage's 'localPos = uniforms.model * position' lands in, NOT the body's own frame
// that 'utils/camera/bodyCompose/sunDirLocal.ts' returns. 'uniforms.model' is the body's tumble
// rotation only (for rotating normal/tangent); the view rotation lives in
// 'uniforms.mvp' alone.
// The reflection probe is CAPTURED in these host axes too ('scheduleProbeCapture'
// hands the host orientation to the face cameras), so 'n'/'r' index it as-is.
//
// One authoritative inter-stage struct so a '@location' drift between the two
// stages is structurally impossible, and it is the module's ONLY
// '@builtin(position)'-bearing struct -- a second one links fine and is rejected
// at 'createShaderModule' (the runtime-only landmine).

struct MeshBodyUniforms {
  mvp: mat4x4<f32>,
  sunDirLocal: vec3<f32>,
  sunVisibleFraction: f32,
  model: mat3x3<f32>,
  camPosLocal: vec3<f32>,
  sinSunAngularRadius: f32,
  ambient: f32,
  metallicFactor: f32,
  roughnessFactor: f32,
  baseColorFactor: vec3<f32>,
  horizonRect: vec4<f32>,
  horizonUp: vec3<f32>,
  horizonUv: vec2<f32>,
  shadowSlot: i32,
  shadowNormalOffsetM: f32,
  lightFromLocal: mat4x4<f32>,
  shadowDepthBiasTexels: f32,
  shadowFilterRadiusTexels: f32,
  shadowFilterSide: i32,
};

struct MeshBodyVSOut {
  @builtin(position) clip: vec4<f32>,
  // Normal and tangent rotated by 'uniforms.model' alone -- host axes, NOT view space.
  @location(0) worldNormal: vec3<f32>,
  // 'w' is the bake's handedness (+/-1); it rides through untouched, and the
  // fragment's bitangent is 'cross(n, t.xyz) * t.w'.
  @location(1) worldTangent: vec4<f32>,
  @location(2) uv: vec2<f32>,
  // Surface point in host axes relative to the body's centre, in metres -- the
  // frame 'camPosLocal' shares, so the view vector is their difference.
  @location(3) localPos: vec3<f32>,
};
