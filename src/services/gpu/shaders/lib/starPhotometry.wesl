// Over the comment budget on purpose: photometric constants whose derivations
// are their documentation.
// The photometric core both star vertex stages share (starCatalog/vertex.wesl,
// the survey octree of leaves and flux-mip aggregates; bodies/starPoints/
// vertex.wesl, the hand-seeded point stars), so a leaf of the same absolute
// magnitude, colour and camera distance renders pixel-identically from either.
// The constants live here so the two stages cannot drift apart; the fragment
// stages share starGlowProfile and the knee in lib/starKnee.wesl.

// Reference star-dot size in px, the divisor for the 'sizePx' slider. TS twin:
// STAR_SIZE_REF_PX in starCullSlack.constants.ts (pinned by a parity test), NOT
// DEFAULT_STAR_SIZE_PX, which only seeds the slider and is deliberately larger.
const STAR_SIZE_REF_PX: f32 = 2.5;

// Floor on a point source's radius in px (scaled by 'sizeScale' like every
// radius), so a lone record stays a visible dot.
const STAR_GLOW_MIN_PX: f32 = 1.5;

// Ceiling on the DRAWN glow radius in px: additive overdraw scales with the sum
// of pi*rPx^2, so near stars would otherwise dominate the pass. The peak is
// computed from the PRE-CEILING radius (starPeakIntensity), so a capped source
// keeps its surface brightness and under-deposits light by (capped/raw)^2.
// Feeding the capped radius to the peak conserves light and blows near survey
// aggregates out into saturated blobs around the Sun.
const STAR_GLOW_MAX_PX: f32 = 384.0;

// Rim value of the bare Gaussian exp(-4 r^2) at r = 1.
const EDGE: f32 = 0.0183156; // exp(-4)

// Integral of starGlowProfile over the unit disc:
//   K_GAUSS = (K_BARE - pi*EDGE) / (1 - EDGE), K_BARE = (pi/4)(1 - e^-4) ~= 0.7711
//           = (0.7711 - 0.05754) / 0.98168 ~= 0.7268.
// A dot deposits I_peak * rPx^2 * K_GAUSS of screen luminance.
const K_GAUSS: f32 = 0.7268;

// The glow both fragment stages paint: the Gaussian shifted down by EDGE and
// rescaled, so it reaches exactly 0 at the rim (no hard-edged disc on saturated
// peaks) with g(0) = 1. Changing its shape means re-deriving K_GAUSS.
fn starGlowProfile(radiusSq: f32) -> f32 {
  return (exp(-radiusSq * 4.0) - EDGE) / (1.0 - EDGE);
}

// Inverse-square reference distance in Mpc: 10 pc, where absolute magnitude is
// defined, so a record's LUT flux is its apparent flux at D_REF.
const D_REF_MPC: f32 = 1e-5;

// Floor on squared camera distance (Mpc^2), (0.1 pc)^2: unclamped, 1/d2
// diverges as the camera flies through a star and flashes the frame white.
const MIN_D2_MPC2: f32 = 1e-14; // (1e-7)^2

// The look knob. A record deposits STAR_FLUX_EXPOSURE * brightness * fluxApp of
// screen luminance. It is the raw inverse-square calibration times
// SHADER_BAKED_NEAR_EXPOSURE (TS side); starExposureRamp divides its anchors by
// that factor, so the two must move together. The camera-distance ramp itself
// rides in on 'brightness'.
const STAR_FLUX_EXPOSURE: f32 = 2400.0;

// Pixels per radian the exposure is calibrated at: a 1080 px canvas at 60deg
// fov, 1080 / (2 tan 30deg). Radii go through toRefPx before the peak, so light
// is deposited per unit SOLID ANGLE at any canvas height or fov. Trades off
// exactly against STAR_FLUX_EXPOSURE, so this stays fixed.
const REF_PX_PER_RAD: f32 = 935.3074360871938;

// Device-pixel radius to reference px; 'pxPerRad' is the drawn target's height
// over the frustum's tangent span. Both vertex stages MUST route their radius
// through this before the peak.
fn toRefPx(rPx: f32, pxPerRad: f32) -> f32 {
  return rPx * (REF_PX_PER_RAD / pxPerRad);
}

// Peak that makes a dot's integrated luminance independent of its radius:
//   I_peak * K_GAUSS * rRefPx^2 == STAR_FLUX_EXPOSURE * brightness * fluxApp.
// fluxApp = 10^(-0.4*absMag) * D_REF^2 / max(d2, MIN_D2_MPC2), times the survey
// aggregate's subtreeStarCount. rRefPx is the PRE-CEILING radius (see
// STAR_GLOW_MAX_PX).
fn starPeakIntensity(brightness: f32, fluxApp: f32, rRefPx: f32) -> f32 {
  return STAR_FLUX_EXPOSURE * brightness * fluxApp / (K_GAUSS * rRefPx * rRefPx);
}
