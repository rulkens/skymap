# `field/` — the analytic v2 field engine

Builds flat arrays of `GalaxyFieldComponent` — anisotropic 3D Gaussians, each
carrying an inverse covariance, a centre, an amplitude and a colour. A ray
through one integrates to `erf`/`erfc` in closed form
(`src/services/gpu/shaders/lib/gaussianIntegral.wesl`), so the emission of a whole mixture is
evaluated per fragment with no marching and no sampling noise. This is the tier
that replaces `v1/`'s star bag.

The builders are **pure** `(geometry, tuning, params, seed) → flat data`: no
`Math.random`, no `Date`, no device handle. That invariant is what keeps a
Worker or compute-pass port open, and it is worth preserving. The device lives
only in the GPU halves: the five renderers' `render/` folders and `stages/`.

## The three builders

Dust, arm-cloud and arm-spur-cloud placement moved GPU-side
(`placeDust.wesl`, `placeArmCloud.wesl`, `placeArmSpurCloud.wesl` under
`src/services/gpu/shaders/milkyWay/ismMap/`); their files here survive only as the
constants/budget-derivation halves the GPU dispatch hosts
(`placement/render/`) still read. Those halves live in
`armClouds/` (counts, radial tilt, footprint integral, ceilings); `arms/` keeps
the ridge vocabulary and spur records.

| entry point                                                                    | output                                   | drawn by                                     |
| ------------------------------------------------------------------------------ | ---------------------------------------- | -------------------------------------------- |
| `buildGalaxyFieldMixture` (emission)                                           | disc, bulge, bar, arm ridges             | `milkyWay/field/fieldSplat/`                 |
| `buildHiiRegions`                                                              | Strömgren shells + OB cores              | `milkyWay/field/hiiSplat/`, own targets      |
| `buildGalaxyIsmMapArmForcing` + `sfEventCatalog` / `buildDustBubblePlacements` | ISM-map forcing grid, SF events, bubbles | `ismMapFluidStep.wesl`, `bubblePresent.wesl` |

All three take the same `GalaxyDescription` that `shared/describeGalaxy` produced
and `v1/generationUniformValues` wrote into v1's generation UBO — which is what
makes the field and the sprites two renderings of one galaxy rather than two
galaxies. That description names no star count, no sprite size and no budget:
those are `v1/`'s, along with the per-population brightness that converts one
into the other. This tier applies no such multiplier — `light` times
`luminosity` IS what a population emits, and its flux is a function of
`luminosity` alone.
The `arms/utils/armRidge*.ts` files hold the ridge curve/width/colour vocabulary every arm
consumer shares; re-deriving a ridge anywhere else is the mistake it exists to
prevent.

## The renderers and the stage runner

The field is five renderers (ADR 0018), each a value with free functions over it:

| renderer               | holds                                                           | functions                                                                |
| ---------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `render/` (field draw) | the splat, HII and dust pipelines, the five header uniforms     | `render/draw/`, `render/encode/`                                         |
| `ismMap/`              | the fluid, blur, tensor and ring-mean kernels; the ISM textures | `render/dispatch/`, `render/jobs/` readbacks                             |
| `placement/`           | the CDF scans and the four placement kernels                    | `render/dispatch/`, `render/jobs/` readbacks                             |
| `volumes/`             | the noise volumes and the mipped star grain                     | `render/jobs/bakeFieldNoiseVolumes`, `render/encode/encodeStarGrainBake` |
| `overlay/` (tool only) | the ISM, orientation and bubble debug views                     | `render/draw/drawFieldOverlay`                                           |

The ISM textures, the scan buffers and the noise volumes are `keyed` resources, allocated on
the field's on edge and released on its off edge (`releaseKeyed`); what is resident is a GPU
fact, never a flag. `create.ts` allocates nothing large and compiles nothing.

`data/galaxyFieldStages.ts` is the effect table. `stages/utils/syncField.ts` runs it once a
frame from the planner: it asks each renderer for `ready()` (so pipelines compile in
parallel), and runs the rows through `runFieldStages` only once the ISM and placement
renderers are compiled. No row records a key before that, so a row skipped while unready runs
exactly once when ready. `FieldState` (on the Milky Way runtime) holds the ledger, the bake's
progress and the CPU copy of the ISM map (an asset slot, read by `youngStars.invMeanNorm`).
`utils/encodeField.ts` is the one encode the app's compute row and the tool share; the tool
also builds the overlay and `probe/utils/createFieldProbe.ts`. Bind groups come from
`bindGroup` at each call site. `plan` takes the eye: near the disc the app shows its
own stars, so `host/utils/youngDiscFade.ts` fades the young tier out there and the plan drops
its pass. The app draws it by default; the `renderer` debug setting switches to v1.

## Per-frame passes

One view's `encode`, in order: the dust column map (one quad per dust
component, stopped at the carve edge), the dust transmit pass (the map's four
slices turned into RGB attenuations once per pixel), then the planned emission
splats (field, shells, young, DIG), each into its own target and sampling that
transmittance. The app then adds the emission targets into `hdr`. Every quad
bounds its component's cut ellipsoid exactly
(`src/services/gpu/shaders/lib/splatSilhouette.wesl`), and an emission
component's cut ends where its column falls under `render.cutFloor`, a floor
the encode scales by the caller's fade.
