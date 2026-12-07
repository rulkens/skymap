// lib/splatSilhouette.wesl — shader-math derivation file (exceeds the usual
// comment budget on that basis): the per-component silhouette-quad vertex
// math shared by the analytic Milky Way field's splat passes: fieldSplat/vertex.wesl
// and hiiSplat/vertex.wesl (one quad per EMISSION component) and
// dustMap/vertex.wesl (one quad per DUST component). All draw instanced
// quads sized to a Gaussian's own screen footprint from the same camera
// basis; this is that footprint, extracted so the vertex stages cannot
// drift apart.
//
// The footprint is that of the CUT ELLIPSOID (p - centre)^T M (p - centre)
// <= cut^2, met with that of the TRUNCATION SPHERE |p - centre| <= SPLAT_CUT
// * boundRadius. The sphere contains the ellipsoid when boundRadius is the
// largest sigma; a builder that stores less truncates its components early
// (youngStarChain.ts). 'cut' is per component: splatCutSq() shrinks it to
// where the component's own column falls under what its target can show.
//
// With Sigma = M^-1 and c the centre in view axes, a plane through the eye
// with normal n touches the ellipsoid iff (n.c)^2 = cut^2 * n^T Sigma n.
// Sigma never appears as a matrix: with M = L L^T, |L^-1 n|^2 = n^T Sigma n,
// so the three view axes carried through L^-1 (SplatAxes) give every entry
// as a dot product, and every 2x2 minor as a cross product, with no
// cancellation for a thin component or a far one.
// tests/services/gpu/shaders/splatSilhouette.bound.test.ts holds a TS twin
// of the bound and its conservativeness sweep.

import package::lib::camera::ndcFromTangent;

// 4.5, not 3: the quad edge clips the Gaussian at the cut, and for the
// wide disc and halo components a 3-sigma clip truncates at a visible
// 1 percent step (the eye reads a hard edge in a smooth HDR gradient long
// before it reads the level). exp(-10.1) at 4.5 sigma is 4e-5 -- below
// anything the target can show.
const SPLAT_CUT: f32 = 4.5;

// A slope bound that does not exist (the footprint runs off to infinity).
const SPLAT_UNBOUNDED: f32 = 1e30;
// Relative growth of the ellipsoid's bound, on top of one texel: f32 error
// in it must never be what clips a footprint.
const SPLAT_PAD: f32 = 1e-3;
// The eye this close (relative) to an axis projection's edge counts as inside it.
const SPLAT_DISC_FLOOR: f32 = 1e-5;
// The ellipsoid's near point this close (relative) to the camera plane
// counts as touching it: that root's slope is unbounded.
const SPLAT_DEPTH_FLOOR: f32 = 1e-6;

// 2 * pi: a Gaussian's column through its centre is amplitude * sqrt(2 pi) * sigma.
const SPLAT_TAU: f32 = 6.283185307;

// The view axes (right, up, forward) carried through the component's inverse
// Cholesky factor, in boundRadius units: |axis|^2 is the variance along it,
// the dot of two is their covariance.
struct SplatAxes {
  right: vec3<f32>,
  up: vec3<f32>,
  forward: vec3<f32>,
}

// L^-1 * direction, for the lower-triangular L packed as (l00, l11, l22) and
// (l10, l20, l21).
fn choleskySolve(direction: vec3<f32>, pivots: vec3<f32>, below: vec3<f32>) -> vec3<f32> {
  let first = direction.x / pivots.x;
  let second = (direction.y - below.x * first) / pivots.y;
  let third = (direction.z - below.y * first - below.z * second) / pivots.z;
  return vec3<f32>(first, second, third);
}

// splatAxes — SplatAxes of one component. M is scaled by boundRadius^2
// first, so its entries sit near 1 whatever the world unit. An M that is
// not positive definite in f32 falls back to the unit sphere, which is the
// component's truncation sphere in these units.
fn splatAxes(
  invCovDiagonal: vec3<f32>,
  invCovOffDiagonal: vec3<f32>,
  boundRadius: f32,
  camRight: vec3<f32>,
  camUp: vec3<f32>,
  camFwd: vec3<f32>,
) -> SplatAxes {
  let radiusSq = boundRadius * boundRadius;
  let diagonal = invCovDiagonal * radiusSq;
  let offDiagonal = invCovOffDiagonal * radiusSq;

  let pivot0 = sqrt(diagonal.x);
  let below10 = offDiagonal.x / pivot0;
  let below20 = offDiagonal.y / pivot0;
  let pivot1 = sqrt(diagonal.y - below10 * below10);
  let below21 = (offDiagonal.z - below20 * below10) / pivot1;
  let pivot2 = sqrt(diagonal.z - below20 * below20 - below21 * below21);

  var axes: SplatAxes;
  // Written so a NaN pivot (the sqrt of a negative) fails the test.
  if (!(pivot0 > 0.0 && pivot1 > 0.0 && pivot2 > 0.0)) {
    axes.right = camRight;
    axes.up = camUp;
    axes.forward = camFwd;
    return axes;
  }
  let pivots = vec3<f32>(pivot0, pivot1, pivot2);
  let below = vec3<f32>(below10, below20, below21);
  axes.right = choleskySolve(camRight, pivots, below);
  axes.up = choleskySolve(camUp, pivots, below);
  axes.forward = choleskySolve(camFwd, pivots, below);
  return axes;
}

// splatCutSq — the squared cut past which a component's column is under
// 'cutFloor', never above SPLAT_CUT^2. A ray at squared Mahalanobis distance
// q integrates at most peak * exp(-q / 2); 'density' is the amplitude times
// all that scales it on its way to the target. 0 back: the whole component
// is under the floor. A floor of 0 turns the adaptive cut off.
//
// The largest variance is bounded by tr(Sigma^4)^(1/4): no eigen-solve, at
// most 3^(1/4) too large (0.27 on the squared cut), and the same from every
// view, so the cut does not breathe as the camera turns.
fn splatCutSq(axes: SplatAxes, boundRadius: f32, density: f32, cutFloor: f32) -> f32 {
  let fullCutSq = SPLAT_CUT * SPLAT_CUT;
  if (!(cutFloor > 0.0)) {
    return fullCutSq;
  }
  let whitened = mat3x3<f32>(axes.right, axes.up, axes.forward);
  let covariance = transpose(whitened) * whitened;
  let covarianceSq = covariance * covariance;
  let largestVariance = sqrt(sqrt(
    dot(covarianceSq[0], covarianceSq[0])
      + dot(covarianceSq[1], covarianceSq[1])
      + dot(covarianceSq[2], covarianceSq[2]),
  ));
  let peak = density * boundRadius * sqrt(SPLAT_TAU * largestVariance);
  // The max keeps a zero-amplitude record's log finite.
  return clamp(2.0 * log(max(peak / cutFloor, 1e-30)), 0.0, fullCutSq);
}

// tangentInterval — the slope interval (lo, hi) that the in-front part of
// the cut ellipsoid covers on one screen axis; lo > hi when nothing is in
// front. 'centerAcross'/'centerDepth' are the centre along that axis and
// along the gaze, 'axisAcross'/'axisDepth' the matching SplatAxes (the unit
// axes themselves for a sphere).
//
// In that axis's plane the ellipsoid projects to an ellipse, and with
// A = c c^T - cut^2 * Sigma the tangent lines through the eye have slopes t
// solving A00 - 2 t A02 + t^2 A22 = 0. Three cases:
//   - the eye inside the ellipse (discriminant <= 0): no bound;
//   - both tangent points in front of the camera plane: the two slopes;
//   - one in front (the ellipse straddles the plane): that slope bounds one
//     side, and the footprint runs to infinity on the ellipse's side of it.
// A tangent point is in front iff (centerAcross - t * centerDepth) *
// (A02 - t * A22) > 0, and A02 - t * A22 is -/+ the discriminant's root at
// the two slopes.
fn tangentInterval(
  cutSq: f32,
  centerAcross: f32,
  centerDepth: f32,
  axisAcross: vec3<f32>,
  axisDepth: vec3<f32>,
) -> vec2<f32> {
  let dualAcross = centerAcross * centerAcross - cutSq * dot(axisAcross, axisAcross);
  let dualCross = centerAcross * centerDepth - cutSq * dot(axisAcross, axisDepth);
  let covDepth = dot(axisDepth, axisDepth);
  let dualDepth = centerDepth * centerDepth - cutSq * covDepth;

  // A02^2 - A00 * A22 = cutSq * (leverSq - areaSq), a difference of two
  // squares rather than of two products near c^4.
  let lever = centerDepth * axisAcross - centerAcross * axisDepth;
  let area = cross(axisDepth, axisAcross);
  let leverSq = dot(lever, lever);
  let areaSq = cutSq * dot(area, area);
  if (leverSq - areaSq <= SPLAT_DISC_FLOOR * (leverSq + areaSq)) {
    return vec2<f32>(-SPLAT_UNBOUNDED, SPLAT_UNBOUNDED);
  }
  let discRoot = sqrt(cutSq * (leverSq - areaSq));

  // The two slopes as stable/A22 (swept: it runs off to infinity as A22
  // passes through 0) and A00/stable (steady through it).
  let rootSign = select(-1.0, 1.0, dualCross >= 0.0);
  let stable = dualCross + rootSign * discRoot;
  let slopeSteady = dualAcross / stable;
  let sideSteady = centerAcross - slopeSteady * centerDepth;
  let frontSteady = sideSteady * rootSign > 0.0;
  var slopeSwept = 0.0;
  var sideSwept = 0.0;
  var frontSwept = false;
  if (abs(dualDepth) > SPLAT_DEPTH_FLOOR * (centerDepth * centerDepth + cutSq * covDepth)) {
    slopeSwept = stable / dualDepth;
    sideSwept = centerAcross - slopeSwept * centerDepth;
    frontSwept = sideSwept * rootSign < 0.0;
  }

  if (frontSwept && frontSteady) {
    return vec2<f32>(min(slopeSwept, slopeSteady), max(slopeSwept, slopeSteady));
  }
  if (frontSteady) {
    return select(vec2<f32>(-SPLAT_UNBOUNDED, slopeSteady), vec2<f32>(slopeSteady, SPLAT_UNBOUNDED), sideSteady > 0.0);
  }
  if (frontSwept) {
    return select(vec2<f32>(-SPLAT_UNBOUNDED, slopeSwept), vec2<f32>(slopeSwept, SPLAT_UNBOUNDED), sideSwept > 0.0);
  }
  return vec2<f32>(1.0, -1.0);
}

// splatNdc — one corner's NDC of a component's silhouette quad.
//
//   corner      — the unit-quad corner from quadCorner(vertexIndex), in [-1,1]^2
//   centerView  — the component centre's VIEW-space offset from the eye
//                 (across camRight, across camUp, along camFwd)
//   boundRadius — the truncation sphere's radius over SPLAT_CUT: the largest
//                 sigma, or less where the builder truncates early
//   axes        — splatAxes() of the component
//   cut         — the Mahalanobis radius of the ellipsoid the footprint
//                 must cover; the fragment's own cut must not exceed it.
//                 The sphere stays at SPLAT_CUT whatever this is.
//   frustum     — (tanLeft, tanRight, tanDown, tanUp), io.wesl's frustum,
//                 used to map view-space tangent slopes to NDC
//   capHalfNdc  — screen-space quad cap (the quad-cap lever), io.wesl's perf.x; 0 disables
//   texelNdc    — one target texel in NDC, per axis
//
// The fragment stage reconstructs its ray FROM the interpolated NDC
// position, so the quad's shape changes only which pixels get shaded, not
// the fs. What comes back is nothing (the off-clip corner (2, 2): behind the
// camera, outside the frustum, or no part of the ellipsoid in front of the
// camera plane) or the axis-aligned rectangle where the ellipsoid's and the
// sphere's tangentInterval()s meet, clamped to the screen. It is the whole
// screen only when the eye is inside both axis projections of both bodies,
// which an eye inside both always is.
//
// capHalfNdc truncates the returned quad's own half-extent, which truncates
// the Gaussian's screen support — fragments outside the smaller quad are
// simply not shaded. Accepted for the HII tiers only (the header lane that
// carries a nonzero cap): their grain texture and the existing near-fade
// already mask a cut edge. An axis with no two-sided bound caps around the
// component's own projected centre, guarded by depth > 1e-4: behind that
// plane the projection is unstable.
fn splatNdc(
  corner: vec2<f32>,
  centerView: vec3<f32>,
  boundRadius: f32,
  axes: SplatAxes,
  cut: f32,
  frustum: vec4<f32>,
  capHalfNdc: f32,
  texelNdc: vec2<f32>,
) -> vec2<f32> {
  let collapsed = vec2<f32>(2.0, 2.0);
  // A dead record has no footprint, and no unit to scale by; neither has a
  // component wholly under its floor (splatCutSq's 0).
  if (!(boundRadius > 0.0) || !(cut > 0.0)) {
    return collapsed;
  }
  let bound = SPLAT_CUT * boundRadius;
  // The truncation sphere fully behind the camera: from inside the disc,
  // half the mixture is behind the eye at any moment. Subsumed by the
  // intervals below; kept as the cheap way out.
  if (centerView.z < -bound) {
    return collapsed;
  }

  // Angular cull on the truncation sphere: the eye-to-sphere tangent cone
  // (half-angle thetaC) against the frustum's own cone (half-angle
  // halfDiag). The rectangle test below is exact for the footprint's
  // bounding box, but a half-infinite box can cross a frustum its curved
  // footprint never enters, and this catches those.
  let dist2 = dot(centerView, centerView);
  if (dist2 > bound * bound) {
    let distEye = sqrt(dist2);
    let sinThetaC = bound / distEye; // < 1: dist2 > bound^2.
    let cosThetaC = sqrt(max(0.0, 1.0 - sinThetaC * sinThetaC));
    let cosA = centerView.z / distEye; // signed: negative when the centre trails the eye.

    // Diagonal frustum half-tangent: each axis's farthest-from-axis edge, so
    // an off-centre window widens the cone.
    let tanHalf = max(abs(frustum.xz), abs(frustum.yw));
    let tanHalfDiag = sqrt(tanHalf.x * tanHalf.x + tanHalf.y * tanHalf.y);
    let cosHalfDiag = 1.0 / sqrt(1.0 + tanHalfDiag * tanHalfDiag);
    let sinHalfDiag = tanHalfDiag * cosHalfDiag;

    // Cull iff angle(centerDir, camFwd) > halfDiag + thetaC, expanded by the
    // angle-sum identity so no acos/asin is needed.
    if (cosA < cosHalfDiag * cosThetaC - sinHalfDiag * sinThetaC) {
      return collapsed;
    }
  }

  let center = centerView / boundRadius;
  let cutSq = cut * cut;
  let ellipsoidX = tangentInterval(cutSq, center.x, center.z, axes.right, axes.forward);
  let ellipsoidY = tangentInterval(cutSq, center.y, center.z, axes.up, axes.forward);
  let sphereCutSq = SPLAT_CUT * SPLAT_CUT;
  let unitDepth = vec3<f32>(0.0, 0.0, 1.0);
  let sphereX = tangentInterval(sphereCutSq, center.x, center.z, vec3<f32>(1.0, 0.0, 0.0), unitDepth);
  let sphereY = tangentInterval(sphereCutSq, center.y, center.z, vec3<f32>(0.0, 1.0, 0.0), unitDepth);
  let ellipsoidLo = vec2<f32>(ellipsoidX.x, ellipsoidY.x);
  let ellipsoidHi = vec2<f32>(ellipsoidX.y, ellipsoidY.y);
  let sphereLo = vec2<f32>(sphereX.x, sphereY.x);
  let sphereHi = vec2<f32>(sphereX.y, sphereY.y);
  if (any(ellipsoidLo > ellipsoidHi) || any(sphereLo > sphereHi)) {
    return collapsed;
  }

  // Only the ellipsoid's bound is padded. The sphere's edge is where an
  // early truncation shows (1 percent of the peak at 3 sigma), so a texel
  // more of it is a visible ring round every compact component.
  let ellipsoidNdcLo = ndcFromTangent(ellipsoidLo, frustum);
  let ellipsoidNdcHi = ndcFromTangent(ellipsoidHi, frustum);
  let pad = texelNdc + SPLAT_PAD * min(ellipsoidNdcHi - ellipsoidNdcLo, vec2<f32>(4.0));
  let ndcLo = max(ellipsoidNdcLo - pad, ndcFromTangent(sphereLo, frustum));
  let ndcHi = min(ellipsoidNdcHi + pad, ndcFromTangent(sphereHi, frustum));
  if (any(ndcLo > ndcHi) || any(ndcLo > vec2<f32>(1.0)) || any(ndcHi < vec2<f32>(-1.0))) {
    return collapsed;
  }
  let screenLo = max(ndcLo, vec2<f32>(-1.0));
  let screenHi = min(ndcHi, vec2<f32>(1.0));
  var mid = 0.5 * (screenLo + screenHi);
  var half = 0.5 * (screenHi - screenLo);
  if (capHalfNdc > 0.0) {
    let twoSided = (max(ellipsoidLo, sphereLo) > vec2<f32>(-SPLAT_UNBOUNDED))
      & (min(ellipsoidHi, sphereHi) < vec2<f32>(SPLAT_UNBOUNDED));
    let cap = vec2<f32>(capHalfNdc);
    var openMid = mid;
    var openHalf = half;
    if (centerView.z > 1e-4) {
      openMid = ndcFromTangent(centerView.xy / centerView.z, frustum);
      openHalf = cap;
    }
    mid = select(openMid, 0.5 * (ndcLo + ndcHi), twoSided);
    half = select(openHalf, min(0.5 * (ndcHi - ndcLo), cap), twoSided);
  }
  return mid + corner * half;
}
