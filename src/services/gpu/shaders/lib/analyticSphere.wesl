// lib/analyticSphere.wesl — the ray-traced-sphere core: hit, equirectangular
// uv, wrap-safe uv gradients, analytic fragment depth.
//
// A body drawn analytically rasterises a coarse proxy shell that circumscribes
// it, and then RECOVERS the real surface per fragment: cast a ray from the
// camera through the fragment's proxy position, intersect the unit sphere at
// the origin, and derive the normal, the texture coordinate and the depth from
// that hit. The silhouette becomes pixel-exact instead of a 48-gon, and the
// normal exact instead of a barycentric blend.
//
// Everything here works in the LOCAL frame, where the body is the unit sphere
// centred at the origin. Oblateness is free in that frame: 'composeBodyMvp'
// folds a body's flattening into a non-uniform model-Z scale, so a flattened
// body is still a unit sphere locally and needs no ellipsoid maths -- provided
// the ray ORIGIN is carried into the same frame ('camPosLocal' takes the
// matching oblateness parameter for exactly this).
//
// Every input arrives as a PARAMETER, the 'lib' convention: WESL has no global
// state, so a lib module cannot see a consumer's '@group'/'@binding'
// declarations. This module declares no bindings, no entry points and no
// '@builtin(position)'-bearing struct.
//
// ## The grazing fallback, and why derivatives run before 'discard'
//
// 'dpdx'/'dpdy' require UNIFORM control flow, so a fragment that samples with
// hand-computed gradients must take them BEFORE it discards -- which means the
// MISSED lanes of a limb quad still feed their neighbours' derivatives, and one
// garbage uv poisons the whole 2x2 quad. So 'hitUnitSphere' returns a plausible
// point on a miss: the ray clamped to its closest-approach parameter and
// normalized onto the sphere, C0-continuous with the true hit across the limb.
// Limb gradients stay finite, and the caller drops the missed lanes afterwards.
//
// ## The uv convention, and the (0, 1] vs [0.5, 1.5) non-difference
//
// The uv is rebuilt from the hit direction in exactly the convention
// 'uvSphereMesh' bakes into its vertices:
//
//   x = cos(lat)cos(lon), y = cos(lat)sin(lon), z = sin(lat)
//   u = lon / TAU + TEXTURE_PRIME_MERIDIAN_U    (the 0.5 map-centre offset)
//   v = lat / PI + 0.5                          (south 0 -> north 1)
//
// 'atan2' returns (-PI, PI], so the raw u lands in (0, 1] rather than the mesh's
// [0.5, 1.5) -- one whole turn apart on the far hemisphere, and the sampler
// addresses u as 'repeat', so the SAMPLED TEXEL is identical. No extra branch.
//
// ## The two-seam gradient trick
//
// What is NOT free is the derivative. Per-fragment u jumps by 1.0 across the
// antimeridian, so a 2x2 quad straddling it sees 'dpdx(u) ~ 1', asks for a
// footprint an entire texture wide and picks the coarsest mip -- a bright
// blurred line down the body. A mesh path never had this: its vertex u is
// monotonic across the whole sphere.
//
// The fix is 'textureSampleGrad' with WRAP-CORRECTED gradients. A SECOND u
// shifted half a turn ('fract(u + 0.5)') puts its own discontinuity on the prime
// meridian, half a sphere from the first, so any quad small enough to matter
// straddles at most one. Per axis, take the smaller-magnitude derivative: on the
// seam that drops the spurious ~1.0 jump; elsewhere the two are equal and the
// choice is a no-op. Every read of the same uv reuses the one corrected pair.
//
// ## Depth: camera-relative at contact range, and NO reversed-Z flip
//
// Writing '@builtin(frag_depth)' is mandatory: the rasteriser's interpolated
// depth belongs to the PROXY, which is nowhere near the surface, so leaving it
// alone would put every body behind everything else. Both depth functions
// return 'clip.z / clip.w' -- byte-for-byte what the rasteriser would have
// produced had it drawn the true surface, on either depth convention.
//
// Projecting a hit through the SAME mvp the vertex stage used is exact only
// far from the surface: that mvp's translation column is the eye offset in
// metres, so on a planet (Mars 3.39e6 m, f32 ulp 0.25 m) a hit 10 m away is a
// difference of two huge numbers and the depth lands 0.02-0.10 m out -- enough
// to swallow or float a mesh parked on the ground. A CAMERA-RELATIVE hit
// ('rd * t', some 3e-6 body radii) through a translation-free 'vp * scale(R)'
// subtracts nothing large in f32. Same reason 'hitUnitSphere' takes
// 'dot(ro, ro) - 1' from f64 ('bodySlabCamAltitudeSq') rather than forming it:
// at that scale it and the textbook near root both cancel catastrophically.
//
// NEAR0 is reversed-Z ('SLAB_REVERSED_Z[NEAR0] = true': infinite far, clear 0,
// 'depthCompare: greater'), and reversed-Z lives entirely inside the projection
// matrix -- clip.z/clip.w already comes out in [0, 1] with 1 at the near plane.
// So there is NO flip to apply, and this stays correct if a slab's convention is
// ever switched. Emitting '1 - z', or branching on a reversedZ flag, would be
// the bug.
//
// Two consequences worth knowing: writing frag_depth disables early-Z for that
// pipeline, and a hit nearer than the near plane is CLAMPED to 1.0 rather than
// clipped away (the vertex-stage near clip no longer governs what is shaded).

import package::lib::math::PI;
import package::lib::math::TAU;
import package::lib::sphere::clip_from_local;

// Fragment outputs of an analytic-sphere draw: the shaded colour (or pick id) and the
// hit's own depth. Neither carries '@builtin(position)': the entry point's position
// arrives through its input struct, and a second position-bearing struct in one linked
// module is rejected at 'createShaderModule' after passing both the build and the linker.
struct SphereFragOut {
  @location(0) colour: vec4<f32>,
  @builtin(frag_depth) depth: f32,
};

struct SpherePickOut {
  @location(0) id: vec4<u32>,
  @builtin(frag_depth) depth: f32,
};

// The equirectangular map-centre registration offset. WESL cannot import the TS
// 'TEXTURE_PRIME_MERIDIAN_U', so the 0.5 is re-encoded here -- the same
// greppable-not-importable arrangement 'earth/fragment.wesl' documents. Source
// of truth: 'src/data/bodies/texturePrimeMeridianU.ts'.
const TEXTURE_PRIME_MERIDIAN_U: f32 = 0.5;

// Radial blow-up of the coarse proxy shell, in body radii. It must exceed the
// mesh's inscribed-silhouette deficit -- '1 - cos(half-step)' -- at the WORST
// point the silhouette can cut a facet, not just the easy one. At a facet's
// edge midpoint only one 7.5 deg step applies: '1 - cos(3.75 deg) = 0.214%' of
// the radius at 48x24 ('sphereTessellation.ts'). Near a facet's diagonal both
// steps combine (half-diagonal roughly 5.3 deg): '1 - cos(5.3 deg) = 0.43%'.
// Either way the proxy's own outline would otherwise clip the analytic sphere
// it exists to reveal, shaving exactly the limb pixels this primitive
// recovers. '1.05 * cos(5.3 deg) = 1.05 * 0.9957 = 1.0455', comfortably
// outside 1.0 even at the worst case, so the projected proxy disc strictly
// contains the true disc at every camera distance. 5% is cheap because the
// proxy is never shaded, only rasterised, and never itself visible: every
// fragment either hits the unit sphere or discards, so the extra 5% never
// reaches a pixel.
//
// Consumers pair it with 'cullMode: front', so the FAR hemisphere of the shell
// is what rasterises. Front faces would vanish the moment the camera crossed
// inside the shell -- a legal close approach, 5% of a body radius above the
// surface -- taking the body with them. The far hemisphere still covers the whole
// disc from in there, because the near hemisphere is behind the eye.
const PROXY_SCALE: f32 = 1.05;

// The outcome of a ray cast at the unit sphere. 'point' is ALWAYS unit length --
// the true entry point on a hit, the closest-approach direction on a miss (see
// the header's grazing fallback). Callers shade from 'point' unconditionally and
// consult 'hit' only when deciding whether to keep the fragment. 't' is the ray
// parameter behind it, so 'rd * t' is the same hit expressed RELATIVE TO THE
// EYE -- the only form precise enough to write depth from at contact range.
struct SphereHit {
  hit: bool,
  point: vec3<f32>,
  t: f32,
};

// A wrap-corrected screen-space derivative pair for an equirectangular uv, ready
// to hand to 'textureSampleGrad'.
struct UvGradients {
  ddx: vec2<f32>,
  ddy: vec2<f32>,
};

// hitUnitSphere — cast 'rayDir' from 'rayOrigin' at the unit sphere centred on the local
// origin. 'rayDir' must be unit length; on a proxy-shell fragment that means
// normalizing the DIFFERENCE after interpolation, since the interpolated proxy
// position is not itself unit length.
//
// 'originAltitudeSq' is 'dot(rayOrigin, rayOrigin) - 1', a parameter because near the surface
// it is a cancellation f32 cannot do (header): the textured path supplies f64.
fn hitUnitSphere(rayOrigin: vec3<f32>, rayDir: vec3<f32>, originAltitudeSq: f32) -> SphereHit {
  let originAlongRay = dot(rayOrigin, rayDir);
  // Near the surface 'originAlongRay * originAlongRay - originAltitudeSq' wins (f64 altitude, small originAlongRay at the
  // horizon); far out originAlongRay*originAlongRay ~ |rayOrigin|^2 swamps f32 and the closest-approach form wins.
  let closestOffset = rayOrigin - originAlongRay * rayDir;
  let discr = select(1.0 - dot(closestOffset, closestOffset), originAlongRay * originAlongRay - originAltitudeSq, originAltitudeSq < 1.0);
  let sqrtDiscr = sqrt(max(discr, 0.0));
  // The far root plainly; the near root as 'c / (-originAlongRay + sqrtDiscr)', which is the same
  // number as '-originAlongRay - sqrtDiscr' without its cancellation -- and that cancellation is
  // total exactly when the eye is near the surface (originAlongRay -> -1, sqrtDiscr -> 1).
  let tFar = -originAlongRay + sqrtDiscr;
  let tNear = originAltitudeSq / tFar;
  // A positive exit root is the hit test. Take the NEAR root when it is in front
  // of the eye, the exit root in the degenerate camera-inside case.
  let didHit = discr >= 0.0 && tFar > 0.0;
  let tSurface = select(tFar, tNear, tNear > 0.0);
  // Grazing fallback for the missed lanes of a limb quad (see the header): the
  // closest-approach parameter, whose point normalizes onto the limb tangent.
  // C0-continuous across the silhouette, so derivatives there stay finite.
  let tGraze = max(-originAlongRay, 0.0);
  let hitDistance = select(tGraze, tSurface, didHit);

  var out: SphereHit;
  out.hit = didHit;
  out.t = hitDistance;
  // 'normalize' does double duty: it is the exact geometric normal for a real
  // hit, and it projects the grazing fallback onto the sphere for a miss.
  out.point = normalize(rayOrigin + rayDir * hitDistance);
  return out;
}

// equirectUvFromDir — a unit direction in the body's local frame to the
// equirectangular uv 'uvSphereMesh' bakes into its vertices. 'dir' is assumed
// unit length (every 'SphereHit.point' is). u lands in (0, 1]; see the header
// for why that is sampler-identical to the mesh's [0.5, 1.5).
fn equirectUvFromDir(dir: vec3<f32>) -> vec2<f32> {
  let lat = asin(clamp(dir.z, -1.0, 1.0));
  let lon = atan2(dir.y, dir.x); // (-PI, PI]
  return vec2<f32>(lon / TAU + TEXTURE_PRIME_MERIDIAN_U, lat / PI + 0.5);
}

// equirectUvGradients — the wrap-safe derivative pair for an equirectangular uv.
// Takes 'dpdx'/'dpdy' internally, so it inherits their UNIFORM-control-flow
// requirement: call it before any 'discard'.
fn equirectUvGradients(uv: vec2<f32>) -> UvGradients {
  // Two u parameterisations half a turn apart, so their seams cannot coincide.
  let uSeamAnti = fract(uv.x);
  let uSeamPrime = fract(uv.x + 0.5);
  let dAntiDx = dpdx(uSeamAnti);
  let dAntiDy = dpdy(uSeamAnti);
  let dPrimeDx = dpdx(uSeamPrime);
  let dPrimeDy = dpdy(uSeamPrime);
  // Per axis, keep the smaller-magnitude derivative: the seam-straddling one
  // carries a spurious whole-turn jump, the other carries the true footprint.
  let dudx = select(dPrimeDx, dAntiDx, abs(dAntiDx) < abs(dPrimeDx));
  let dudy = select(dPrimeDy, dAntiDy, abs(dAntiDy) < abs(dPrimeDy));
  // v is monotonic pole to pole -- no seam, so its derivative is taken plainly.
  var out: UvGradients;
  out.ddx = vec2<f32>(dudx, dpdx(uv.y));
  out.ddy = vec2<f32>(dudy, dpdy(uv.y));
  return out;
}

// fragDepthFromClip — the '@builtin(frag_depth)' value for a point projected through
// a clip matrix. No reversed-Z branch: see the header. 'clipMatrix' and 'localPoint' must share one
// frame: either the body's absolute local frame with the vertex stage's own mvp, or
// a hit taken RELATIVE TO THE EYE with the translation-free 'vpCamRelLocal'.
fn fragDepthFromClip(clipMatrix: mat4x4<f32>, localPoint: vec3<f32>) -> f32 {
  let clip = clip_from_local(clipMatrix, localPoint);
  return clip.z / clip.w;
}
