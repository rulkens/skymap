// milkyWay/field/io.wesl — byte-layout contract (comments.md budget
// exception): the offset authority for the CPU packer's header
// (packFieldUniforms.ts). The ANALYTIC Milky Way field is a Gaussian mixture
// whose line integral is evaluated per fragment, one instanced quad per
// component. Its own struct, deliberately NOT the sprite tier's: nothing here
// is a billboard, and the per-fragment RAY this pass needs has no home there.
//
// HEADER (uniform, binding 0), its bytes rewritten every frame:
//
//   offset 0   : eye: vec4      (xyz eye in the galaxy frame, w exposure)
//   offset 16  : camRight: vec4 (galaxy-frame camera basis, w cutFloor)
//   offset 32  : camUp: vec4
//   offset 48  : camFwd: vec4   (into the screen)
//   offset 64  : frustum: vec4  (tanLeft, tanRight, tanDown, tanUp), signed
//   offset 80  : counts: vec4   (emissionCount, dustOffset, dustCount, primaryCount)
//   offset 96  : counts2: vec4  (spurCloudStart, dustMapHeightPx, targetWidthPx, targetHeightPx)
//   offset 112 : dustExtinction: vec4 (A_lambda/A_V per channel, w unused)
//   offset 128 : dustNoise: vec4 (tileUnits, amplitude, cloudOffset, contrastExp)
//   offset 144 : dustSlices: vec4 (t1, t2, t3, unused)
//   offset 160 : debugView: vec4 (dustViewIntensity, ismMapViewIntensity, orientationViewIntensity, galaxyWeight)
//   offset 176 : ismMapChannels: vec4 (gasWeight, recentSfWeight, activityWeight, dustWeight)
//   offset 192 : bubbleView: vec4 (intensity, ismMapSeedingWeight, ismMapSeedingCap, ismMapSeedingGlobalMean)
//   offset 208 : dustDetail: vec4 (strength, hiiTextureScale, hiiTextureContrast, starGrainFeatureScale)
//   offset 224 : dustCarve: vec4 (carve, sharpness, stretch, spurCloudEnd)
//   offset 240 : youngStars: vec4 (contrastGamma, invMeanNorm, nearFadeStart, nearFadeEnd)
//   offset 256 : perf: vec4 (starGrainMean, starGrainWarpAmp, armCloudStart, armCloudEnd)
//   total: 272 bytes.
//
// The ray comes from a camera BASIS plus the four frustum tangents rather
// than an inverse view-projection: no matrix inverse and no depth-convention
// bookkeeping (lib/camera.wesl's cameraRayFromNdc). The tangents carry any
// lens shift, so an off-centre window needs no separate term.
//
// counts: .x is the live EMISSION component count, the central galaxy's plus
// every extra's, and an emission draw's instance count. .y/.z locate the dust
// slice appended after them (dustOffset == emissionCount): the dust map pass
// draws it, one quad per dust component, into the dust column map. .w is
// primaryCount, the CENTRAL galaxy's share of counts.x (packed first): the
// gate 'instanceIndex < primaryCount' keeps an extra's emission from ever
// reading the primary's dust.
//
// counts2: .x is spurCloudStart, the spur-cloud reservation's start index
// into 'comps', paired with dustCarve.w (spurCloudEnd); an absent range packs
// (0, 0), which no instance index falls in. .y is dustMapTex's own pixel
// height, which dustMap/fragment.wesl band-limits its noise octaves against.
// .zw is THIS pass's own target size in px: dustAttenuation.wesl turns
// 'input.pos.xy' into a normalized dust UV with it, since the dust targets
// carry their own divisor.
//
// dustNoise erodes the primary's whole dust slice (dustMap/fragment.wesl).
// tileUnits (.x) is the world span of one full wrap of dustNoiseBake.wesl's
// volume; amplitude (.y) 0 disables the erosion and the shader branches out;
// cloudOffset (.z) is the index WITHIN the dust slice where the particle
// cloud starts; contrastExp (.w) is 1/textureContrast, inverted CPU-side
// (deriveDustHeaderLanes.ts), so a HIGHER contrast is a SMALLER exponent.
//
// dustSlices is the VIEW-DEPENDENT depth partition the dust map accumulates
// into. One whole-ray column put a hard 50% floor on obscuration, because the
// dust's tau centroid sits INSIDE the emitting material; four slices [0,t1),
// [t1,t2), [t2,t3), [t3,inf) attenuate each slice's emission by only the tau
// in front of IT. With D = distance(eye, origin) and R = the dust's reach (3x
// its widest component's sigmaR): tNear = max(D-R, 0.02*R), tFar = D+R,
// t_k = tNear*(tFar/tNear)^(k/4). Geometric, not linear: from OUTSIDE the
// galaxy the [tNear,tFar] band is thin and the spacing degenerates to linear
// across the span the dust occupies; from INSIDE, the 0.02*R floor engages
// and the spacing turns logarithmic, right for a view where dust in the
// observer's own arm matters as much as dust 8 kpc away. Packed once so
// dustMap/fragment.wesl and dustAttenuation.wesl agree on the same edges.
//
// debugView: .xyz are the debug views' crossfade weights, each in [0,1];
// dustPresent, ismMapPresent and orientationPresent each multiply by their
// own lane. .w is galaxyWeight, 1 minus the largest of the view weights
// floored at 0, which every emission fragment multiplies in, so two views
// live at once never double-dim the galaxy.
//
// ismMapChannels scale ismMapPresent.wesl's four channels before its palette
// multiply, so zeroing three isolates the fourth. .w (dust) is deliberately
// unclamped: rims legitimately overshoot to 8.
//
// bubbleView: .x is bubblePresent's crossfade weight. .yzw are
// ismMapPresent.wesl's "seeding" view, the composite density
// ismMapDustCdfScan.wesl's evalWeight consumes: .y is the view's weight
// (CPU-forced to 0 when there is no map or the mean is 0), .z the within-RING
// ratio cap (0 = uncapped), .w the mean of the map's per-ring dust means, the
// global mean the placement CDF's radial-envelope term divides by. The
// per-ring means themselves ride ismMapRingMeansBuf, a storage buffer only
// ismMapPresent.wesl's bind group references.
//
// dustDetail: .x is the high-pass strength. dustMap/fragment.wesl multiplies
// each dust splat's slices by the ISM map's detail ratio at that splat's
// closest-approach point, at ACCUMULATION, so it parallaxes with the splats;
// 0 disables it. .yzw are the HII tier's lanes, real only in an HII header
// (the field header packs 0, its components never carrying a nonzero
// textureWeight): hiiTextureScale/hiiTextureContrast (.yz) feed hiiNoise.wesl's
// hiiNoiseTerm, and scale 0 lets a pass skip the noise sample on a uniform
// branch; starGrainFeatureScale (.w) multiplies STAR_GRAIN_POINT_SIGMA_FRAC
// into the pixel footprint past which a grain octave is resolved into the mean.
// The grain never reads .z: its contrast is baked (bake:starGrain).
//
// dustCarve carves the dust's silhouette (dustMap/carve.wesl). carve (.x)
// <= 0 is the MANDATORY identity: the shader branches out, because the
// smoothstep alone would reshape the profile even at carve near 0. Carving
// REMOVES mass, so raising it darkens the cloud. sharpness (.y, 0..1) narrows
// the smoothstep window; stretch (.z, >= 1, 1 = isotropic) elongates the
// noise along the disc's local azimuth. .w is spurCloudEnd (see counts2.x).
//
// youngStars, real only in an HII header: contrastGamma (.x) is the exponent
// shaping the young tier's read of the ISM map's 'stars' tracer; invMeanNorm
// (.y) is the CPU-computed 1/(texel-area-weighted mean of pow(stars,
// contrastGamma)), which keeps the shaped read at mean 1 so the tier's
// calibrated total flux holds. nearFadeStart/nearFadeEnd (.zw) are
// boundRadius multiples of shadeCommon.wesl's near-camera fade (hiiNearFade),
// applied to every HII group; <= 0 disables it.
//
// TEMPORARY star-grain knobs (removed with the workbench sliders), real only
// in an HII header: dustExtinction.w is starGrainLodBias, dustSlices.w is
// starGrainFootprintAniso, perf.x is starGrainMean (packed 1 when absent).
//
// perf: .x is starGrainMean (above). .y is starGrainWarpAmp (world units), real
// only in an HII header: starGrain.wesl's domain-warp displacement. .zw are
// armCloudStart/armCloudEnd, real only in the FIELD header: fieldSplat/
// renorm.wesl applies the arm-cloud scale to instances in that range.
//
// COMPS (read-only storage, binding 1): every mixture's components back to
// back (the central galaxy's emission, then each background extra's already
// in world space, then the central galaxy's dust slice last), four vec4 each;
// records.wesl's FieldComponentRec is the layout authority. A storage array
// because a uniform's 64 KiB caps near 1000 components.
//
// Per component: the WORLD-space inverse covariance M of
// exp(-0.5*(p-center)^T*M*(p-center)), six independent entries, because a
// component's warp shear tilts it out of any axis-aligned frame. Index 1 of M
// is the DISC POLE (+Y). boundRadius is the world-space max sigma,
// warp-inflated. textureWeight is nonzero only on HII components, and its
// SIGN picks the texture: positive (shell, DIG) samples dustNoiseTex's ridged
// field, negative (YOUNG STARS) samples starGrainTex's point grains.
// starsWeight is nonzero only on young-star chain components, a SEPARATE lane
// because a chain component carries both at once.
//
// Dust components reuse FieldComponentRec with two re-readings: amplitude is
// the central V-band extinction density per unit length, and color is the
// per-channel A_lambda/A_V ratio. The primary's attenuation does NOT read
// that colour: the dust map sums the components into four tau columns first,
// so the law arrives in the header's dustExtinction lane.
//
// DUST MAP (binding 2): the screen-space optical-depth accumulation the dust
// map pass splats the PRIMARY galaxy's dust into, additively and
// order-independent, one channel per dustSlices bin. Sized by its OWN
// divisor: the dust splat is far higher-frequency than the emission field,
// and fieldTex's coarser target decimates thin lanes into beads. The emission
// pipelines never bind it: dustTransmit/fragment.wesl turns it into per-slice
// attenuations once per pixel, and dustPresent reads it raw by a 1:1 texel
// load, so dustViewTex must keep the dust map's size.
//
// DUST TRANSMIT (bindings 17 + 6): dustTransmitTex, a three-layer array at
// the dust map's own size holding the four slices' RGB attenuations
// (dustTransmit/io.wesl has the lane table). The emission passes run at their
// own (coarser) resolution, so a 1:1 texel load would be wrong: they sample
// through 'dustTransmitSmp' by a normalized UV built from counts2.zw.
// Bilinear is not a correct box downsample of a finer source, so fine dust
// structure can shimmer under camera motion.
//
// Bindings 3/7/8 belong to dustDetail.wesl and 14 to dustMap/fragment.wesl,
// declared THERE so io.wesl does not force them into every pipeline's auto
// layout.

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
// Bindings 4/5: the baked ridged-noise volume (dustNoiseBake.wesl), shared
// by the dust map's erosion and hiiNoise.wesl's hiiNoiseTerm. Every pipeline
// here uses 'layout: auto', which derives a bind-group layout from the
// bindings the SHADER actually references, so a pipeline whose module does
// not import a binding never gains its entry.
@group(0) @binding(4) var dustNoiseTex: texture_3d<f32>;
@group(0) @binding(5) var dustNoiseSmp: sampler;
// Bindings 6/17: the per-slice dust attenuations and their sampler; only
// dustAttenuation.wesl imports them. rgba16float is filterable in WebGPU
// core, so a plain 'filtering' sampler suffices.
@group(0) @binding(6) var dustTransmitSmp: sampler;
@group(0) @binding(17) var dustTransmitTex: texture_2d_array<f32>;
// Bindings 10/11: the baked, mip-mapped star-grain volume
// (createStarGrainVolume.ts), uncorrelated point grains for the YOUNG STARS branch of the HII texture
// breakup; only starGrain.wesl imports them.
@group(0) @binding(10) var starGrainTex: texture_3d<f32>;
@group(0) @binding(11) var starGrainSmp: sampler;
// Bindings 12/13: the baked warp volume (warpNoiseBake.wesl), VALUE noise
// for starGrain.wesl's domain warp, kept apart from dustNoiseTex's gradient
// noise; only starGrain.wesl imports them.
@group(0) @binding(12) var warpNoiseTex: texture_3d<f32>;
@group(0) @binding(13) var warpNoiseSmp: sampler;
