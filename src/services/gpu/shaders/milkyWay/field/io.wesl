// milkyWay/field/io.wesl — layout for the ANALYTIC Milky Way field: a
// Gaussian mixture whose line integral is evaluated per fragment, one
// instanced quad per component, as the closed-form alternative to sampling
// the same density with sprites.
//
// Its own struct, deliberately NOT the sprite tier's: nothing here is a
// billboard, so viewProj, the billboard basis and the px clamps are all
// dead weight, while the per-fragment RAY this pass needs has no home in
// that layout at all.
//
// ## Byte layout (canonical — the offset authority for the CPU packer's
// HEADER uniform only; 'comps' layout authority is records.wesl, see below)
//
// HEADER (uniform, binding 0) — unchanged every frame in shape though its
// bytes are rewritten every frame (the camera and the exposure fade move):
//
//   offset 0   : eye: vec4      (xyz eye in the galaxy frame, w exposure)
//   offset 16  : camRight: vec4 (galaxy-frame camera basis, w unused)
//   offset 32  : camUp: vec4
//   offset 48  : camFwd: vec4   (into the screen)
//   offset 64  : frustum: vec4  (tanLeft, tanRight, tanDown, tanUp), signed
//   offset 80  : counts: vec4   (emissionCount, dustOffset, dustCount, primaryCount)
//   offset 96  : counts2: vec4  (spurCloudStart, dustMapHeightPx, fieldWidthPx, fieldHeightPx)
//   offset 112 : dustExtinction: vec4 (A_lambda/A_V per channel, w unused)
//   offset 128 : dustNoise: vec4 (tileUnits, amplitude, cloudOffset, contrastExp)
//   offset 144 : dustSlices: vec4 (t1, t2, t3, unused)
//   offset 160 : debugView: vec4 (dustViewIntensity, ismMapViewIntensity, orientationViewIntensity, galaxyWeight)
//   offset 176 : ismMapChannels: vec4 (gasWeight, recentSfWeight, activityWeight, dustWeight)
//   offset 192 : bubbleView: vec4 (intensity, ismMapSeedingWeight, ismMapSeedingCap, ismMapSeedingGlobalMean)
//   offset 208 : dustDetail: vec4 (strength, hiiTextureScale, hiiTextureContrast, spare)
//   offset 224 : dustCarve: vec4 (carve, sharpness, stretch, spare)
//   offset 240 : youngStars: vec4 (contrastGamma, invMeanNorm, nearFadeStart, nearFadeEnd)
//   offset 256 : perf: vec4 (quadCapNdc, starGrainWarpAmp, spare, spare)
//   total: 272 bytes.
//
// counts.x is the live EMISSION component count — the central galaxy's plus
// every extra's, drawn one quad each (see fieldSplat/vertex.wesl). counts.y/.z locate
// the dust slice that follows them: dustOffset == emissionCount (dust is
// always appended AFTER every emission component), dustCount its length.
// Dust components are NEVER drawn as quads — the draw call's instance count
// is counts.x, not counts.x + counts.z — each primary emission fragment
// instead reads the dust slice back for it (dustAttenuation.wesl's
// componentEmission). counts.w is primaryCount, the CENTRAL galaxy's own
// emission share of counts.x (its components are packed first): the gate
// 'instanceIndex < primaryCount'
// is what keeps an extra's emission from ever reading the primary's dust.
//
// counts2.x is spurCloudStart (Task 15) — the spur-cloud tier's own
// reservation start index into 'comps' (galaxyFieldMixture.ts's
// spurCloudReservation.offset), paired with dustCarve.w (spurCloudEnd)
// below; fieldSplat/fragment.wesl's fs gates its spurCloudRenorm multiply on
// 'input.inst' falling in [spurCloudStart, spurCloudEnd). Both default 0 —
// an empty range that never matches any real instance index, the same
// "absent means inert" idiom every other optional lane here uses. Previously
// unused/held as a placeholder purely so the offsets below it (and
// packFieldUniforms.ts's FIELD_HEADER_FLOATS) would not move if it were ever
// claimed — now claimed. counts2.y is dustMapHeightPx, dustMapTex's own pixel height
// (createGalaxyRenderTargets.ts's rebuildDust sizes it to
// reducedSize(render.dustDivisor) — see the DUST MAP entry below; dustMapTex's
// extent is independent of fieldTex's) — read by dustMap.wesl's dust-noise
// multiplier below, to band-limit the baked volume's four octaves against
// the fragment's own world-space pixel footprint. counts2.zw is fieldSizePx
// (fieldWidthPx, fieldHeightPx), fieldTex's own pixel size
// (reducedSize(render.fieldDivisor)) — dustAttenuation.wesl's componentEmission
// is the one reader: it
// runs at the FIELD's resolution but samples dustMapTex at the DUST map's own
// (now different, usually finer) resolution, so it needs its own target's
// extent to turn 'input.pos.xy' into a normalized UV instead of a direct
// texel index — see the DUST MAP entry below.
//
// dustNoise (offset 128) erodes the primary's whole dust slice
// (dustMap.wesl's fs) — the particle cloud is the ONLY dust tier (see
// dustDiscShape.ts's header on the CPU side for why there is no
// kiloparsec-scale smooth-disc component alongside it), so a single noise
// sample here erodes texture rather than reading as one giant blotch.
// tileUnits (.x) is the world span of one full wrap of dustNoiseBake.wesl's
// baked volume; amplitude (.y) is the erosion strength — 0 disables it, and
// the shader branches out entirely rather than sampling for a no-op 1.0;
// cloudOffset (.z) is the index WITHIN the dust slice (relative to
// dustOffset, matching dustMap.wesl's own 'input.inst') where the particle
// cloud starts — always 0 now that it's the only tier, kept as a live field
// rather than deleted since the byte layout below still reserves it. The
// multiplier rides THIS accumulation pass rather than a consumer
// (dustAttenuation.wesl, dustPresent/fragment.wesl): both read the eroded column from here
// with no second code path. contrastExp (.w) is dustMap.wesl's signed power
// exponent shaping the noise about its own midpoint — 1/textureContrast,
// inverted CPU-side (deriveDustHeaderLanes.ts) so a HIGHER contrast slider
// value maps to a SMALLER exponent (harder filament edges)
// with the shader itself doing one plain pow().
//
// dustSlices (offset 144) is the VIEW-DEPENDENT depth partition the dust map
// accumulates into instead of one whole-ray column — a single mean depth put
// a hard 50% floor on obscuration (everything nearer than the mean read as
// unobscured no matter how much dust existed), because the dust's own tau
// centroid sits INSIDE the emitting material both for an edge-on lane over
// the disc and for the view from inside it. Four slices [0,t1), [t1,t2),
// [t2,t3), [t3,inf) fix that by attenuating each slice's own emission by only
// the tau in front of IT, so opacity can go to 100% as tau does.
// createGalaxyEngine.ts's drawFrame computes t1..t3 once per frame from
// D = distance(eye, origin) and R = the dust's own reach (3x its widest
// component's sigmaR, held by the dustHeaderLanes node): tNear = max(D-R,
// 0.02*R), tFar = D+R, t_k = tNear*(tFar/tNear)^(k/4). Geometric, not linear,
// spacing: from OUTSIDE the galaxy D-R is large and the [tNear,tFar] band is
// thin, where geometric spacing degenerates to linear across exactly the
// span the dust occupies; from INSIDE, D-R goes negative, the 0.02*R floor
// engages, and the spacing turns logarithmic — right for a view where dust
// in the observer's own arm matters as much as dust 8 kpc away. Packed once
// here so dustMap.wesl (which writes the slices) and dustAttenuation.wesl (which reads
// all four back) agree on the same edges.
//
// debugView (offset 160) carries the three debug-view crossfade sliders
// (createGalaxyEngine.ts's render.dustViewIntensity/ismMapViewIntensity/
// orientationViewIntensity, each in [0,1]) plus galaxyWeight, the ONE
// combined dimming factor for the galaxy's own emission — 1 minus the
// largest of the three, floored at 0, so two views live at once never
// double-dim the galaxy. Every emission fragment's fs (fieldSplat/fragment.wesl,
// hiiSplat/shadeCommon.wesl's hiiExposureMultiply) multiplies its final colour
// by .w; dustPresent.wesl/ismMapPresent.wesl/orientationPresent.wesl each
// multiply by their own lane (.x/.y/.z) instead of gating a whole pass on
// a boolean, which is what makes the three crossfade independently rather
// than replace one another.
//
// ismMapChannels (offset 176) is ismMapPresent.wesl's own per-channel
// isolation control, orthogonal to debugView.y (the whole view's crossfade
// weight): the palette there sums gas+old+recent+dust, and with all four
// always visible there was no way to tell which one you were looking at. .w
// (dustWeight) scales the packed texel's own .w lane — the conserved dust
// channel, deliberately unclamped: rims legitimately overshoot to 8, and
// clamping would clip real signal. Each
// weight independently scales its channel before the palette multiply, so
// zeroing three isolates the fourth.
//
// bubbleView (offset 192) is bubblePresent.wesl's own crossfade weight —
// the SF-event catalog's (buildDustBubblePlacements.ts) bubble/cavity overlay, a
// SECOND, independent star-formation model drawn alongside ismMap's own view
// so the two can be compared directly. Not folded into debugView: that vec4
// is full (dust/ismMap/orientation/galaxyWeight), and reusing
// ismMapChannels.w would name a bubble weight after an unrelated ismMap
// channel. Only .x is bubblePresent.wesl's own; .y/.z/.w are ismMapPresent.wesl's
// "seeding" debug view (dust-seeding spike) — the exact composite density
// ismMapDustCdfScan.wesl's evalWeight consumes (placeDust.wesl's own CDF
// sampler), not another raw channel: .y is the view's own weight (CPU-forced
// to 0, view dark, when there is no map or the mean below is 0 —
// createGalaxyModel.ts's ismMapSeedingView), .z is the CDF's ONE tempering
// knob, dust.cloud.dustPlacementCap ?? 0 (the same ringCap evalWeight reads)
// — a within-RING ratio cap, 0 = uncapped, .w is
// arrayMean(ismMapRingMeans(map, texel => texel.dust)) — the mean of the
// map's own per-ring means, the SAME global mean the placement CDF's
// radial-envelope term divides by. No ambient subtraction: the pedestal is
// seeded ambient*gasProfile(r) and advected by the generator, so it is
// itself structure the CDF places into, not a floor to clear. The per-ring
// means .z/.w normalise against are NOT here — 512 floats has no home in a
// vec4 — they ride ismMapRingMeansBuf, a dedicated read-only storage buffer
// only ismMapPresent.wesl's own bind group references (createIsmMapOutput.ts's
// ringMeansBuffer/writeRingMeans), written at the same cadence as this
// header's own .z/.w. Together the three (.y weight, .z cap, .w globalMean)
// plus the buffer let ismMapPresent.wesl reproduce ismMapDustCdfScan.wesl's
// density formula byte-for-formula, so this view cannot drift from what
// placement actually consumes — see that file's own evalWeight and
// ismMapPresent.wesl's fs for the mirrored math.
//
// dustDetail (offset 208) is S4's high-pass strength: dustMap.wesl's fs
// (dustDetail.wesl) multiplies each dust splat's own slices by the ISM map's
// detail ratio (map density over an 8-texel-blurred copy, ismMapDustBlur.wesl)
// at that splat's closest-approach point — applied once, at ACCUMULATION, so
// it parallaxes with the splats instead of stamping one flat pattern across
// the whole depth column. Both consumers (dustAttenuation.wesl, dustPresent/fragment.wesl) see
// it through the column with no second read; 0 disables it. The
// accumulation multiply scales its deviation by a mean-1 sample of the baked
// noise volume so the 2D map's contrast doesn't extrude into vertical
// curtains (dustMap.wesl).
//
// .yz are unrelated to S4 — they ride this vec4's two free lanes only
// because they were free, not because they are "dust detail": hiiTextureScale/
// hiiTextureContrast are the HII tier's own tier-global noise-modulation knobs
// (GalaxyHiiTuning.textureScale/textureContrast), read by hiiNoise.wesl's
// hiiNoiseTerm for EVERY HII draw's fragments regardless of which group
// (shell/DIG/associations) a component belongs to — only each component's own
// textureWeight (records.wesl's FieldComponentRec) varies per group. hiiTextureScale 0 is what
// lets the shader skip the noise sample entirely via a uniform branch — the
// primary field pass packs 0 here always, since its own components never
// carry a nonzero textureWeight, so the far larger disc/arms fragment count
// never pays for a sample it would just multiply by zero. .w is the SAME
// free lane the seeding view's cap and dustDetail.wesl's legacy/swept blend
// weight passed through before each moved on — now starGrainFeatureScale,
// deriveFieldFrameLanes's per-frame blend of render.starGrainFeatureScaleNear/
// Far by camera distance (defaults 2/15, live-tunable): starGrain.wesl's
// starGrainTerm multiplies it by STAR_GRAIN_POINT_SIGMA_FRAC (the baked
// point's fixed sigma-as-tile-fraction, starGrain.wesl's own const) to get the
// pixel footprint past which an octave has resolved into the volume's mean
// and skips its fetch. The grain does not read .z: its contrast is baked
// (galaxyFieldStages.ts's bake:starGrain). Same "only the HII header carries a real
// value" asymmetry as hiiTextureScale/Contrast above; the primary field
// pass packs 0, harmless for the same reason (its components never carry a
// nonzero textureWeight, so starGrainTerm never runs there).
//
// dustCarve (offset 224) is S5's silhouette carving — dustMap.wesl's fs turns
// the smooth Gaussian envelope into a sharp fractal edge instead of eroding
// only its interior (which dustNoise above already does). carve (.x) is the
// depth knob; <= 0 is the MANDATORY identity — the shader branches out
// entirely, because the smoothstep alone would reshape the profile even at
// carve near 0. Unlike dustNoise's mean-1 multiplier, carving REMOVES mass
// (see dustMap.wesl's dustCarveMask doc), so raising it darkens the cloud —
// deliberate; the tau slider compensates. sharpness (.y, 0..1) narrows the
// smoothstep window at 1 (a hard, defined edge) and widens it at 0 (soft).
// stretch (.z, >=1) elongates the shared noise field along the disc's local
// azimuthal direction (dustMap.wesl's stretchNoiseCoord) — stage 1 of wisp
// anisotropy; 1 is isotropic (identity). .w is spurCloudEnd (Task 15) — the
// spur-cloud reservation's own END index, paired with counts2.x
// (spurCloudStart) above; unrelated to S5, riding this row's one free lane
// the same "free lane, not thematically related" precedent youngStars .zw
// and dustDetail .yz both already set.
//
// youngStars (offset 240) is the HII header's shading/misc row: §5's
// shader-side read of the ISM map's 'stars' tracer for the YOUNG STARS chain
// tier PLUS the tier-global near-camera fade window, which applies to every
// HII group (shells/DIG/associations alike), not just young stars — the row
// just had the free lanes. hiiSplat/youngFragment.wesl's fs (and
// extrasFragment.wesl's young branch), inside its existing star-grain
// branch, multiplies a chain component's own term by a shaped sample of
// starsWeight (records.wesl's FieldComponentRec; see the comps doc below). contrastGamma (.x) is
// tuning.hii.youngStars.contrast, the exponent shaping that read; invMeanNorm
// (.y) is packFieldUniforms.ts's CPU-computed 1/(texel-area-weighted mean of
// pow(stars, contrastGamma)) — restructuring the read via gamma would
// otherwise drain or inflate the tier's calibrated total flux, so this
// renormalises it back to mean 1 (Q3's mean-1 contract). nearFadeStart/
// nearFadeEnd (.zw) are render.hiiNearFadeStart/hiiNearFadeEnd, boundRadius
// multiples of shadeCommon.wesl's near-camera fade (hiiNearFade; see its own header) — <= 0
// disables the fade there. Only the HII header carries real values
// (mirroring hiiTexture's own doc below) — the primary field draw's own
// components never carry a nonzero starsWeight, and its header packs this
// row's fade lanes 0 too (dead weight behind the vs/fs's own dustDetail.y
// gate, but zero is also the fade's own "off" value).
//
// perf (offset 256) is the screen-space quad cap (the quad-cap lever): .x, quadCapNdc, is a
// ceiling on splatSilhouette.wesl's own quad half-extent in NDC — 0 disables
// it (the mandatory identity, same idiom as dustCarve's carve lane), 1.0
// spans the full viewport height from a centered quad. Only the HII header
// carries a real value (same "only the HII header" asymmetry as hiiTexture/
// youngStars above); the field header packs 0, so its own draw AND
// dustMap.wesl's (which binds only fieldUbo, never the HII header) stay
// byte-identical to before this row existed. .y, starGrainWarpAmp
// (render.starGrainWarpAmp, world units, default 0.12), is starGrain.wesl's
// own live calibration knob — the domain-warp displacement that keeps the
// YOUNG STARS point-grain volume from visibly repeating every
// STAR_GRAIN_TILE_UNITS; see that file's starGrainTerm for the shredding
// ceiling (~1x tile) the user is expected to stay under. Same "only the HII
// header" asymmetry as .x — the field header packs 0, harmless since its own
// components never carry a nonzero textureWeight and starGrainTerm never
// runs there. .zw are armCloudStart/armCloudEnd (Task 15) — the INVERSE
// asymmetry from .xy: only the FIELD header carries real values here (the
// arm cloud has no HII counterpart), so the HII header packs both 0, an
// empty range no HII instance index ever falls in. fieldSplat/fragment.wesl's
// fs gates its armCloudRenorm multiply on 'input.inst' falling in
// [armCloudStart, armCloudEnd).
//
// COMPS (read-only storage, binding 1) — every mixture's components back to
// back (the central galaxy's emission, then each background extra's,
// already carried into world space — see transformGalaxyFieldComponent.ts —
// then the central galaxy's dust slice last), four vec4 each. A storage
// array has no fixed capacity the way a uniform array does, which is the
// whole reason this lives in its own binding: a uniform's 64 KiB caps it
// near 1000 components (~3 galaxies' worth), and N extras must be able to
// outgrow that. The CPU packer sizes the backing GPUBuffer to counts.x +
// counts.z (growing, never per-frame).
//
// The ray comes from a camera BASIS plus the four frustum tangents rather
// than an inverse view-projection: no matrix inverse and no depth-convention
// bookkeeping (lib/camera.wesl's cameraRayFromNdc). The tangents carry any
// lens shift, so an off-centre window needs no separate term.
//
// Per component, the WORLD-space inverse covariance M of
// exp(-0.5*(p-center)^T*M*(p-center)), plus amplitude, colour and a centre,
// are records.wesl's FieldComponentRec — that struct is the layout
// authority for 'comps', not an offset scheme documented here.
// Six independent M entries, not three sigmas and a tilt: a component's own
// warp shear (buildGalaxyFieldMixture, linearised about its centre) tilts it
// out of any axis-aligned frame. Index 1 of M is the DISC POLE (+Y).
// boundRadius (world-space max sigma, warp-inflated — see
// GalaxyFieldComponent) sizes the per-instance quad in fieldSplat/vertex.wesl
// and hiiSplat/vertex.wesl. textureWeight
// (GalaxyFieldComponent's own field) is 0 (untouched) for every producer
// except buildHiiShellsAndYoungWithSegments.ts's pushes — hiiSplat's fragments mix ITS MAGNITUDE
// against hiiNoiseTerm or starGrainTerm (erosionFragment.wesl/youngFragment.wesl/
// extrasFragment.wesl; see dustDetail's own doc above).
// The SIGN, not a second lane, is what picks the texture: positive (shell,
// DIG) samples dustNoiseTex's ridged ISM field, negative (YOUNG STARS)
// samples starGrainTex's uncorrelated point grains — the smallest per-
// component flag that fits, since textureWeight was already the one field
// every HII push threads through and no other producer ever sets it.
// starsWeight is 0 (untouched) for every producer except youngStarChain.ts's
// pushes (GalaxyYoungStarsTuning.mapDepth) — a SEPARATE lane from
// textureWeight, not a second sign flag on it, since a chain component
// carries both at once (its own star-grain texture AND its stars-map
// modulation depth). hiiSplat/youngFragment.wesl's fs reads it as g3.w
// unconditionally (extrasFragment.wesl's fs the same, inside its
// negative-textureWeight branch) — see the youngStars header row above.
//
// Dust components (past dustOffset) reuse this exact FieldComponentRec with
// two re-readings, not two new fields: amplitude (emission) is the
// component's central V-band extinction density, per unit length; color
// (emission) is the per-channel A_lambda/A_V extinction ratio
// (dustDiscShape.ts's dustExtinctionRgb), not a tint — carried per
// component for a future per-extra dust loop, but NOT what the primary
// galaxy's attenuation actually reads: dustMap.wesl sums every dust
// component down to four depth-sliced tau columns before dustAttenuation.wesl's
// componentEmission ever sees it, so the per-component colour lane has nowhere left to apply for the
// primary. The law dustAttenuation.wesl's componentEmission uses instead arrives per-frame, in this
// header's own dustExtinction lane below. boundRadius and center mean the
// same thing they do for an emission component; textureWeight is left 0,
// since dust never sets it.
// Dust components are consumed by dustMap.wesl's own splat pass now, not
// looped over inside the emission fragment's fs anymore — see binding 2.
//
// DUST MAP (binding 2) — the screen-space depth-sliced optical-depth
// accumulation dustMap.wesl splats the PRIMARY galaxy's dust into,
// additively: (tau_0, tau_1, tau_2, tau_3), one channel per dustSlices bin
// above, replacing splat.wesl's former per-fragment dust loop (see
// dustAttenuation.wesl's header and the grill-session doc's N1). Purely additive and
// order-independent like the single-column map it replaced — each channel is
// still just an optical-depth sum, only partitioned by depth now instead of
// collapsed to one mean. Sized to reducedSize(render.dustDivisor) — its OWN
// divisor (createGalaxyRenderTargets.ts's rebuildDust), independent of
// fieldTex's: the dust splat is far higher-frequency than the smooth
// emission field, and sharing fieldTex's coarser target decimated thin lanes
// into beads — the bug that motivated giving it a divisor of its own.
//
// dustPresent.wesl (the JWST view) renders into its OWN target, dustViewTex,
// ALSO sized to reducedSize(render.dustDivisor) by that same rebuildDust
// call — so its 1:1 framebuffer-coord texel load stays valid even though the
// two maps do not share fieldTex's extent. A resolution
// mismatch there is still invisible in types: it silently decimates any lane
// thinner than the mismatch into beads, or misregisters the whole map toward
// one corner.
//
// The emission pipelines never bind this map: dustTransmit/fragment.wesl
// turns it into per-slice attenuations once per pixel (DUST TRANSMIT below),
// and dustPresent reads it raw.
//
// DUST TRANSMIT (bindings 17 + 6) — dustTransmitTex, a three-layer array at
// the dust map's own size holding the four slices' RGB attenuations
// (dustTransmit/io.wesl has the lane table). dustAttenuation.wesl's
// componentEmission runs at each pass's own (coarser) resolution, so a 1:1
// texel load would be wrong — it samples through 'dustTransmitSmp', a
// normalized-UV, linearly filtered sample built from counts2.zw
// (fieldSizePx) above. Bilinear is not a correct box downsample of a finer
// source, so fine dust structure can shimmer under camera motion; a mip
// chain sampled at the resolution ratio's LOD would fix that and is a
// deliberate, not-yet-done follow-up.
//
// Bindings 3/7/8 belong to dustDetail.wesl (grid uniform, ismCartesianSmp,
// ismCartesianTex) — declared THERE, not here, so io.wesl does not force
// them into every pipeline's auto layout. Binding 9 (a packed map's blur
// divisor) is absent from every render pipeline: dustMap.wesl's S4 detail
// term and youngFragment.wesl's §5 stars-map read both sample
// ismMapCartesianBake.wesl's one-shot world-xz re-bake (R=detail ratio,
// G=stars) through the same affine UV (dustDetail.wesl's ismCartesianUv);
// the blur pass that produces it runs once, upstream of the bake, not per
// consumer. Binding 14 belongs to dustMap/fragment.wesl alone (Task 9's
// dustRenorm storage scale, GPU-written by ringReduce.wesl's csSurvivorSum
// — see that binding's own doc). The remaining bindings keep their numbers
// so every pipeline and bind group here stays as written.

import package::milkyWay::field::records::FieldComponentRec;

struct FieldUniforms {
  eye: vec4<f32>,
  camRight: vec4<f32>,
  camUp: vec4<f32>,
  camFwd: vec4<f32>,
  frustum: vec4<f32>,
  counts: vec4<f32>,
  counts2: vec4<f32>,
  dustExtinction: vec4<f32>,
  dustNoise: vec4<f32>,
  dustSlices: vec4<f32>,
  debugView: vec4<f32>,
  ismMapChannels: vec4<f32>,
  bubbleView: vec4<f32>,
  dustDetail: vec4<f32>,
  dustCarve: vec4<f32>,
  youngStars: vec4<f32>,
  perf: vec4<f32>,
};

@group(0) @binding(0) var<uniform> uniforms: FieldUniforms;
@group(0) @binding(1) var<storage, read> comps: array<FieldComponentRec>;
@group(0) @binding(2) var dustMapTex: texture_2d<f32>;
// Bindings 4/5: the baked ridged-noise volume (dustNoiseBake.wesl) —
// dustMap.wesl's own erosion term AND hiiNoise.wesl's hiiNoiseTerm both import
// these two (the latter is what lets HII sprites share dust's ISM texture
// rather than baking a second volume). Every pipeline here uses
// 'layout: auto' (createGalaxyEngine.ts), which derives a bind-group layout
// from the bindings the SHADER actually references, so a pipeline whose
// module does not import a binding never gains its entry — each pipeline's
// bind group stays exactly the bindings its own shader references,
// unaffected by this file growing.
@group(0) @binding(4) var dustNoiseTex: texture_3d<f32>;
@group(0) @binding(5) var dustNoiseSmp: sampler;
// Bindings 6/17: the per-slice dust attenuations and their sampler — ONLY
// dustAttenuation.wesl imports them (the DUST TRANSMIT entry above).
// rgba16float is filterable in WebGPU core, so a plain 'filtering' sampler
// suffices.
@group(0) @binding(6) var dustTransmitSmp: sampler;
@group(0) @binding(17) var dustTransmitTex: texture_2d_array<f32>;
// Bindings 10/11: the baked, mip-mapped star-grain volume
// (createStarGrainVolume.ts) —
// starGrain.wesl's starGrainTerm samples these for the YOUNG STARS
// (association) branch of the HII texture breakup ONLY; hiiNoiseTerm's
// shell/DIG branch keeps reading dustNoiseTex/dustNoiseSmp above. Own
// bindings (not a reuse of 4/5) because the two volumes encode different
// things — dustNoiseTex is a smooth, correlated ridged field, this one is
// scattered, uncorrelated point grains — and only starGrain.wesl imports
// them (dustMap.wesl has no association branch), so 'layout: auto' only
// adds these two entries to hiiYoungPipe's and hiiExtrasPipe's bind
// groups, not dustMapPipe's.
@group(0) @binding(10) var starGrainTex: texture_3d<f32>;
@group(0) @binding(11) var starGrainSmp: sampler;
// Bindings 12/13: the baked warp volume (warpNoiseBake.wesl) — split out of
// dustNoiseTex so starGrain.wesl's domain-warp displacement can stay VALUE
// noise (blocky, high headroom) after dustNoiseBake.wesl itself went
// gradient-noise for dust/DIG/shell erosion (a smoother field that made a
// mean-0.5-honest warp signal a bad fit). Only starGrain.wesl imports
// these, so 'layout: auto' adds them to hiiYoungPipe/hiiExtrasPipe's bind
// groups exactly like 10/11, and leaves hiiErosionPipe/fieldSplatPipe
// (which never import starGrain.wesl) untouched.
@group(0) @binding(12) var warpNoiseTex: texture_3d<f32>;
@group(0) @binding(13) var warpNoiseSmp: sampler;
