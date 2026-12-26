// starCatalog/vertex.wesl — vertex-pull billboard stage for the survey (Gaia
// bin) stars. Derivation-heavy file: the header carries the photometry.
//
// One instance = one octree record (a row's own star, or a row's flux-mip blob,
// the 'aggregate'). cut.wesl leaves a draw list per stream; an instance finds its node
// from its place in that list with no search, rebuilds the node's
// camera-relative box from the static node table, and pulls its record from the
// per-source blob. Bindings: @group(0) uniforms (rebased view-projection + viewport),
// @group(1) cut* (cutIo.wesl structs and this stream's list), @group(2) records,
// @group(3) the dust's extinction row and kRgb, reached only by `vs`.
//
// ## Record unpack (the inverse of packStarGpuRecords)
//
// Two u32 per record, offsets a 16-bit fraction of the owning node's box:
//   xyWord = x (bits 0..15) | y (16..31)
//   zMagColourWord = z (bits 0..15) | absMagIdx (16..22) | colorIdx (23..28)
//
// ## World reconstruction
//
// cutIo.wesl's camera split makes node-minus-camera integer-exact, and
// recordRelCamCells sums in the one order that stays exact up close:
//   worldRelCam = ((node - camCell) + (offset / 65536) * 2^level - camFrac)
//                 * cellEdgeMpc
// summed in integer sub-cells, exact up close whatever the compiler reorders.
//
// ## Flux-integrated glow
//
// Target: an aggregate deposits the same integrated luminance as the children it
// stands for, so an LOD transition is photometrically invisible.
//
//   1. Flux is additive. flux = 10^(-0.4 * absMag) dequantizes the record's
//      magnitude. An aggregate stores its subtree's MEAN star flux
//      (tools/stars-rs/src/octree/aggregate.rs stores -2.5*log10(sum/N)), because a summed
//      magnitude of thousands of stars is 10+ mag past the LUT's single-star
//      floor and would clamp (a box lattice, and a flux jump at refine).
//      Multiplying by 'blobCount' (1.0 for an own record) recovers the summed
//      light: EXPOSURE * mean * N equals the sum of the children's
//      EXPOSURE * flux, and the cut is a covering partition, so nothing counts
//      twice. Exact below the knee; across it the concave rolloff makes the
//      refined sum slightly brighter, an accepted seam wobble in bright cores,
//      the price of preserving hue (fragment.wesl).
//
//   2. A Gaussian dot of peak I and pixel radius rPx deposits I * rPx^2 *
//      K_GAUSS (the integral over the unit disc of the rim-zeroed profile; see
//      lib/starPhotometry.wesl, fragment.wesl). Setting
//      I = EXPOSURE * fluxApp / (K_GAUSS * rPx^2) makes total luminance
//      invariant to rPx, which only chooses a bright core or a soft glow.
//
// ## Apparent flux: inverse-square dimming
//
// LUT flux is intrinsic; depositing it undimmed blows the far field white.
//   fluxApp = flux * D_REF_MPC^2 / max(distSqMpc2, MIN_D2_MPC2)
// where distSqMpc2 is the record's squared camera distance (Mpc^2), taken from
// worldRelCam before corner expansion.
//   D_REF_MPC = 1e-5 Mpc = 10 pc, where absolute magnitude is defined: the factor
//     is 1 at 10 pc.
//   MIN_D2_MPC2 = (1e-7)^2 = (0.1 pc)^2 floors distSqMpc2 against the fly-through pole,
//     which would flash the frame white; no real view gets that close.
// f32 range: the brightest aggregate flux ~2.5e9 times D_REF^2 = 1e-10 is ~0.25
// before the /distSqMpc2, which only shrinks it; a faint far leaf underflows harmlessly,
// its light is in an ancestor aggregate.
//
// ## Dust extinction
//
// The dust between the eye and the record (lib/extinction.wesl) dims its flux by the luminance
// transmittance and takes the hue into the tint. A leaf reads it once here, so intensity and the
// pick rank see the dimmed star. An aggregate's blob spans tens of px of dust lanes, so it
// hands fsLinear the distance bracket and dims per fragment, before the Fog cap. A view with
// no row (captures, the pick) draws `vsPlain` and `fsLinearPlain`, which read none of it.
//
// ## Radius
//
// A leaf is a point source: its radius is a legibility floor. An aggregate is
// extended: its radius grows to its box's on-screen footprint (worldLenToPx of
// the box edge), so adjacent far glows meet edge to edge. 'isAgg' comes from the
// stream (a row draws its own records and its blob in different lists); a select
// picks the box extent, 0 for own records. The user's sizePx slider
// scales it, a spread control that leaves total luminance alone (fact 2).
//
// One deliberate exception to fact 2: STAR_GLOW_MAX_PX bounds only the DRAWN
// radius while the peak divides by the UNCAPPED one, so a near aggregate whose
// footprint outgrows the ceiling freezes at the surface brightness it held at
// the cap and under-deposits by (rPx/rPxRaw)^2, rather than concentrating its
// growing 1/d^2 flux into a saturated fixed-size blob.
//
// ## Brightness and glow overlap
//
// Deposited luminance is STAR_FLUX_EXPOSURE (the eye-tuned baseline) *
// uniforms.brightness * fluxApp, so brightness changes the total, unlike sizePx.
// uniforms.glowOverlap multiplies the AGGREGATE radius so glows spill past their box
// and melt the box lattice; folded into the radius, it divides the peak by
// glowOverlap^2 and luminance is conserved. Leaves select 1.0.

import package::starCatalog::io::VSOut;
import package::starCatalog::io::StarUniforms;
import package::octree::cutIo::CutNode;
import package::octree::cutIo::CutUniforms;
import package::octree::cutIo::CutStream;
import package::octree::cutIo::nodeEdgeCells;
import package::octree::cutIo::nodeLevel;
import package::octree::cutIo::nodeOwnCount;
import package::octree::cutIo::OPACITY_CHANNELS;
import package::octree::cutIo::recordRelCamCells;
import package::octree::cutIo::leafEntryNode;
import package::octree::cutIo::leafEntryBlock;
import package::lib::starTint::starTint;
import package::lib::camera::worldToClip;
import package::lib::billboard::triCorner;
import package::lib::billboard::expandBillboardScreen;
import package::lib::billboard::worldLenToPx;
import package::lib::starPhotometry::STAR_SIZE_REF_PX;
import package::lib::starPhotometry::STAR_GLOW_MIN_PX;
import package::lib::starPhotometry::STAR_GLOW_MAX_PX;
import package::lib::starPhotometry::D_REF_MPC;
import package::lib::starPhotometry::MIN_D2_MPC2;
import package::lib::starPhotometry::starPeakIntensity;
import package::lib::starPhotometry::toRefPx;
import package::lib::pickDepthBands::PICK_BAND_SURVEY_STAR_EPS;
import package::lib::focusUniforms::FocusUniforms;
import package::lib::focusUniforms::focusAlphaMultiplier;
import package::lib::focusUniforms::FOCUS_PICK_EXCLUDE_BELOW;
import package::lib::extinction::ExtinctionBracket;
import package::lib::extinction::extinctionBracket;
import package::lib::extinction::extinctionClipUv;
import package::lib::extinction::extinctionDimAt;
import package::lib::extinction::EXTINCTION_PC_PER_MPC;

@group(0) @binding(0) var<uniform> uniforms: StarUniforms;
@group(1) @binding(0) var<uniform> cut: CutUniforms;
@group(1) @binding(1) var<storage, read> cutNodes: array<CutNode>;
@group(1) @binding(2) var<storage, read> cutOpacity: array<f32>;
@group(1) @binding(3) var<storage, read> cutList: array<u32>;
@group(1) @binding(4) var<uniform> cutStream: CutStream;
@group(2) @binding(0) var<storage, read> records: array<u32>;
@group(3) @binding(0) var extinctionRow: texture_2d<u32>;
@group(3) @binding(1) var<uniform> extinctionKRgb: vec3<f32>;

// Dequant constants, mirroring the frozen windows in
// src/data/starCatalog/starPhotometryLut.ts (never diverge):
//   lutIndexToAbsMag(i) = STAR_ABSMAG_MIN + (i + 0.5) * STAR_ABSMAG_STEP
//   colorIdxToBpRp(i)   = STAR_COLORIDX_MIN + (i + 0.5) * STAR_COLORIDX_STEP
const STAR_ABSMAG_MIN: f32 = -6.0;
const STAR_ABSMAG_STEP: f32 = 0.19;
const STAR_COLORIDX_MIN: f32 = -0.6;
// (4.4 - (-0.6)) / 64
const STAR_COLORIDX_STEP: f32 = 0.078125;

// packStarGpuRecords' word layout.
const OFFSET_MASK: u32 = 0xffffu;
const GPU_Y_SHIFT: u32 = 16u;
const GPU_ABSMAG_SHIFT: u32 = 16u;
const GPU_ABSMAG_MASK: u32 = 0x7fu;
const GPU_COLOR_SHIFT: u32 = 23u;
const GPU_COLOR_MASK: u32 = 0x3fu;

// Pick pass only: floors the billboard radius so a sub-pixel star still covers a
// clickable pixel at its true screen position. Geometry only; the pick fragment
// ignores intensity.
const STAR_PICK_MIN_RADIUS_PX: f32 = 3.5;

// Near-sprite dissolve (visual pass only). The nearest resolvable star gets a
// true-scale sphere composed in f64 (fieldStarSpherePass), so the sprite
// dissolves as that sphere resolves instead of sitting on top of it. The
// fade keys on the star's would-be solar-diameter sphere size in px, the quantity
// the sphere layer gates on, so the hand-off is single-sourced and seamless at
// every viewport size.
//
// TS twins (keep in sync):
//   SOLAR_RADIUS_MPC       = SOLAR_RADIUS_KM (data/bodies/solarRadiusKm.ts)
//                            * KM_TO_MPC (data/scaleUnits.ts)
//   STAR_SPHERE_RESOLVE_PX = STAR_RESOLVE_PX
//                            (layers/starCatalog/bodies/starResolvePx.ts)
const SOLAR_RADIUS_MPC: f32 = 2.25668425e-14;
const STAR_SPHERE_RESOLVE_PX: f32 = 4.0;
// worldLenToPx reports the true apparent size (lib/camera.wesl's pxPerRad); the
// 1/tan(30 degrees) factor places the hand-off where the app's 60 degree fov
// puts it. The TS twin is the bare threshold.
const STAR_SPHERE_FADE_START_PX: f32 = STAR_SPHERE_RESOLVE_PX * 1.73205;
// 0.5 turns the box edge's full on-screen span into a dot radius; tan(30
// degrees) matches the 60 degree fov as above.
const AGGREGATE_BOX_RADIUS_FACTOR: f32 = 0.5 * 0.57735;
// The sprite is fully gone at this multiple of the fade start: wide enough that
// the dissolve spans many frames of a focus descent, narrow enough that the
// sprite is long gone by framing distance.
const STAR_SPRITE_FADE_END_RATIO: f32 = 4.0;

// One record's decode, shared by both vertex entries: which record this instance is, where it
// sits relative to the camera and the light it carries before distance and dust.
struct StarRecord {
  live: bool,
  isAgg: bool,
  base: u32,
  colorIdx: u32,
  nodeOpacity: f32,
  cellScaleMpc: f32,
  // The record's own flux, times its subtree's star count for an aggregate.
  flux: f32,
  worldRelCam: vec3<f32>,
};

// 'cutStream.blockShift' is 3 for the leaf list (blocks of 8 own records per
// entry) and 0 for the aggregate list (one blob per entry, local 0).
fn starRecordAt(instanceIndex: u32) -> StarRecord {
  var rec: StarRecord;
  let shift = cutStream.blockShift;
  let entry = cutList[instanceIndex >> shift];
  let nodeIdx = leafEntryNode(entry);
  let bits = cutNodes[nodeIdx].bits;
  let local = (leafEntryBlock(entry) << shift) | (instanceIndex & ((1u << shift) - 1u));
  rec.isAgg = cutStream.isBlob == 1u;
  let ownCount = nodeOwnCount(bits);
  // A spare instance of the node's last block stays 'live = false'.
  if (!rec.isAgg && local >= ownCount) { return rec; }
  rec.live = true;
  rec.cellScaleMpc = nodeEdgeCells(bits) * cut.cellEdgeMpc;
  // firstRecord is pool-absolute, so 'base' is too: the pick reads it as is.
  rec.base = cutNodes[nodeIdx].firstRecord + select(local, ownCount, rec.isAgg);
  rec.nodeOpacity = cutOpacity[nodeIdx * OPACITY_CHANNELS + cutStream.isBlob] * cut.opacity;
  let subtreeStarCount = select(1.0, f32(cutNodes[nodeIdx].blobCount), rec.isAgg);

  let xyWord = records[rec.base * 2u + 0u];
  let zMagColourWord = records[rec.base * 2u + 1u];

  let offset = vec3<u32>(xyWord & OFFSET_MASK, xyWord >> GPU_Y_SHIFT, zMagColourWord & OFFSET_MASK);
  let absMagIdx = (zMagColourWord >> GPU_ABSMAG_SHIFT) & GPU_ABSMAG_MASK;
  rec.colorIdx = (zMagColourWord >> GPU_COLOR_SHIFT) & GPU_COLOR_MASK;

  rec.worldRelCam = recordRelCamCells(
    cutNodes[nodeIdx].grid, nodeLevel(bits), offset, cut.camCell, cut.camFrac, cut.camSub
  ) * cut.cellEdgeMpc;

  let absMag = STAR_ABSMAG_MIN + (f32(absMagIdx) + 0.5) * STAR_ABSMAG_STEP;
  rec.flux = pow(10.0, -0.4 * absMag) * subtreeStarCount;
  return rec;
}

// A spare instance: outside the clip volume.
fn culledStar() -> VSOut {
  var skip: VSOut;
  skip.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
  return skip;
}

// 'vs' dims by the dust row (header, 'Dust extinction'); 'vsPlain' is the same star with no dust,
// for a view that has no row, and reaches no extinction binding at all.
@vertex
fn vs(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> VSOut {
  let rec = starRecordAt(instanceIndex);
  if (!rec.live) { return culledStar(); }
  let center = worldToClip(uniforms.cam, rec.worldRelCam);
  let distSqMpc2 = dot(rec.worldRelCam, rec.worldRelCam);
  let bracket = extinctionBracket(sqrt(distSqMpc2) * EXTINCTION_PC_PER_MPC);
  let leafDust = extinctionDimAt(extinctionRow, extinctionClipUv(center), bracket, extinctionKRgb);
  let dust = select(leafDust, vec4<f32>(1.0), rec.isAgg);
  return starVertexOut(rec, vertexIndex, center, dust, bracket);
}

@vertex
fn vsPlain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> VSOut {
  let rec = starRecordAt(instanceIndex);
  if (!rec.live) { return culledStar(); }
  let center = worldToClip(uniforms.cam, rec.worldRelCam);
  return starVertexOut(rec, vertexIndex, center, vec4<f32>(1.0), ExtinctionBracket(0u, 0.0));
}

fn starVertexOut(
  rec: StarRecord,
  vertexIndex: u32,
  center: vec4<f32>,
  dust: vec4<f32>,
  bracket: ExtinctionBracket,
) -> VSOut {
  let isAgg = rec.isAgg;
  let worldRelCam = rec.worldRelCam;
  let distSqMpc2 = dot(worldRelCam, worldRelCam);
  let atten = (D_REF_MPC * D_REF_MPC) / max(distSqMpc2, MIN_D2_MPC2);
  let corner = triCorner(vertexIndex);
  let fluxApp = rec.flux * atten * dust.a;


  let sizeScale = uniforms.sizePx / STAR_SIZE_REF_PX;
  let extentMpc = select(0.0, rec.cellScaleMpc, isAgg);
  let boxRadiusPx = worldLenToPx(uniforms.cam, extentMpc, center.w) * AGGREGATE_BOX_RADIUS_FACTOR;
  let overlap = select(1.0, uniforms.glowOverlap, isAgg);
  // Floor first, then the size/overlap spread: 'rPxRaw' is the radius the
  // luminance-conserving photometry wants. The absolute ceiling applies last and
  // bounds only the DRAWN radius.
  let rPxRaw = max(STAR_GLOW_MIN_PX, boxRadiusPx) * sizeScale * overlap;
  // An aggregate past the refine threshold is one the cut could not open (its
  // chunk not resident, or the budget spent): it draws at the footprint it had
  // at the threshold, the largest a refining blob ever shows. Like the absolute
  // ceiling it under-deposits, so it never out-shines the stars that replace it.
  let refineCapPx = sqrt(cut.refineThresholdSq) * uniforms.cam.pxPerRad
    * AGGREGATE_BOX_RADIUS_FACTOR * sizeScale * overlap;
  let rPx = min(select(STAR_GLOW_MAX_PX, min(STAR_GLOW_MAX_PX, refineCapPx), isAgg), rPxRaw);

  // Peak from the UNCAPPED radius in reference px (toRefPx), so light is
  // conserved per unit solid angle across canvas sizes: I_peak * K_GAUSS *
  // rRefPx^2 == EXPOSURE * fluxApp (header, 'Radius' exception).
  let intensity = starPeakIntensity(uniforms.brightness, fluxApp, toRefPx(rPxRaw, uniforms.pxPerRad));

  // Aggregate surface-brightness cap, the user's 'Fog cap': a near
  // sub-threshold aggregate deposits its honest summed light as a box-filling
  // glow that reads as fog around the Sun. Leaves stay uncapped so bright
  // resolved stars still bloom. Deliberately non-physical: light above the
  // ceiling is discarded, since spreading it wider (as glowOverlap does) is what
  // makes the fog. The fragment applies it, after the aggregate's dust.
  let peakCap = select(intensity, uniforms.aggregateIntensityCap, isAgg);

  // Focus dim: stars outside a focused structure's sphere recede by the rule the
  // survey galaxies use, at this record's own position (an aggregate dims by its
  // box record, so the low-res glow dims too). Exactly 1.0 at rest.
  let focus = FocusUniforms(
    vec4<f32>(uniforms.focusCenterRelCam, uniforms.focusApparentRadiusMpc),
    uniforms.focusBlend,
    uniforms.focusPhysicalRadiusMpc,
    0.0,
    0.0,
  );
  let focusMult = focusAlphaMultiplier(worldRelCam, focus);

  // Near-sprite dissolve (constants above). It fades ANY near record, not just
  // the focused star's: the sphere's presence is keyed on proximity too, so a
  // distance-keyed fade matches it and needs no per-focus uniform. Only the
  // nearest star gets a sphere; a second one this close fades with none, which
  // parsec-scale spacing between field stars makes vanishingly rare.
  // The fade starts once the sphere is ~1.7x the resolve threshold, so the sphere
  // is always resolved first; at 1080 px it runs from ~1.3 AU (start) to ~0.3 AU
  // (gone), well outside the ~0.02 AU framing distance.
  //
  // The peak stays on the UNFADED rPx, so deposited light falls as spriteFade^2
  // (fixed peak, shrinking area), a smooth dim-out; folding the fade into the
  // peak's radius would conserve luminance into a brighter dot that pops out at
  // zero. Outside the band spriteFade is exactly 1.0. The pick pass selects 1.0,
  // so a near star stays clickable.
  let sphereDiamPx = worldLenToPx(uniforms.cam, 2.0 * SOLAR_RADIUS_MPC, center.w);
  let fadeIn = smoothstep(
    STAR_SPHERE_FADE_START_PX,
    STAR_SPHERE_FADE_START_PX * STAR_SPRITE_FADE_END_RATIO,
    sphereDiamPx
  );
  let spriteFade = select(1.0 - fadeIn, 1.0, uniforms.pickPass == 1u);
  let rPxVisual = rPx * spriteFade;

  // Pick pass only: the floor rides a select that is 0.0 in the visual pass, and
  // max(rPxVisual, 0.0) == rPxVisual, so visual geometry is byte-identical.
  let pickFloorPx = select(0.0, STAR_PICK_MIN_RADIUS_PX, uniforms.pickPass == 1u);
  let rPxDraw = max(rPxVisual, pickFloorPx);

  let screenOffset = expandBillboardScreen(uniforms.cam, center, rPxDraw, corner);

  var out: VSOut;
  out.clip = center + vec4<f32>(screenOffset, 0.0, 0.0);

  // Depth. VISUAL pass: the true clip-z (depthless additive, reversed-Z
  // infinite-far slab). PICK pass is depth tested and wants IMPORTANCE order, not
  // distance: a Gaia field star must not steal a click from a famous star a
  // parsec behind it. Every survey star is forced onto the band
  // 'z = w * PICK_BAND_SURVEY_STAR_EPS', below the scene-star band, so it loses
  // to scene and famous stars, glints and spheres and sits above only the Milky
  // Way backdrop. Within the band the apparently brighter star wins, because the
  // cut lists nodes in no fixed order and a constant depth would let the draw
  // order pick between overlapping dots. The rank spreads the band over
  // [1, 1.9) x eps, under the scene band at 2 x eps; log2 of apparent flux spans
  // about -100..+21, so (log2 + 100) / 128 stays inside [0, 1].
  let pickRank = 0.9 * clamp((log2(max(fluxApp, 1e-30)) + 100.0) / 128.0, 0.0, 1.0);
  let pickZ = out.clip.w * PICK_BAND_SURVEY_STAR_EPS * (1.0 + pickRank);
  out.clip.z = select(out.clip.z, pickZ, uniforms.pickPass == 1u);

  // A star the focus dims is not hit-testable, as for the survey galaxies.
  if (uniforms.pickPass == 1u && focusMult < FOCUS_PICK_EXCLUDE_BELOW) {
    out.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
  }

  out.uv = corner;

  let bpRp = STAR_COLORIDX_MIN + (f32(rec.colorIdx) + 0.5) * STAR_COLORIDX_STEP;
  out.color = starTint(bpRp) * dust.rgb;
  out.opacity = rec.nodeOpacity;
  out.intensity = intensity * focusMult;
  out.peakCap = peakCap * focusMult;
  out.recordIdx = rec.base;
  out.dustNear = bracket.near;
  out.dustBlend = bracket.blend;
  return out;
}
