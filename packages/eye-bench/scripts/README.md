# Eye bench environment maps

`bakeEnvironments.py` turns Poly Haven equirect HDRIs into the lighting files the eye bench loads:
a prefiltered specular cube map, 9 spherical-harmonic (SH) coefficients for diffuse light,
brightness statistics and a preview. Output goes to `data/raw/eye/env/` (git-ignored).

## Run

```bash
# 1. download (2k .hdr, ~6 MB each, ~32 MB total), one directory per slug under data/raw/eye/env/src/
#    URL: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/<slug>_2k.hdr
#    The API asks for a User-Agent that names the client (we send "eye-bench-asset-fetch") and a visible Poly Haven credit.
# 2. bake (about 1 minute per environment) and check
python3 -I packages/eye-bench/scripts/bakeEnvironments.py            # all five, writes environments.json
python3 -I packages/eye-bench/scripts/bakeEnvironments.py --only lebombo
python3 -I packages/eye-bench/scripts/bakeEnvironments.py --selftest # synthetic checks + face dumps in env/selftest/
```

Needs numpy and Pillow. The source files are treated as data only; nothing from them is executed.

## Environments (CC0, from [Poly Haven](https://polyhaven.com))

| id (slug)                  | label              | author                         |
| -------------------------- | ------------------ | ------------------------------ |
| `studio_small_09`          | Studio softboxes   | Sergej Majboroda               |
| `lebombo`                  | Window room        | Greg Zaal                      |
| `kloofendal_overcast`      | Overcast outdoors  | Greg Zaal                      |
| `noon_grass`               | Clear sun          | Greg Zaal                      |
| `cobblestone_street_night` | Night street lamps | Greg Zaal, Jenelle van Heerden |

Source page of each: `https://polyhaven.com/a/<slug>`. Anything that shows these in a UI should credit Poly Haven.
`environments.json` lists id, label, files, licence, source URL and author for the loader.

## Files per environment (`<id>` = slug)

- `<id>.cube.f16`: the cube map, headerless. `<id>.json`: sizes and lighting numbers. `<id>.preview.png`: 1024x512 sRGB equirect.
- Size on disk: 4,192,320 bytes per cube file plus about 3 KB JSON and a 0.5 to 1 MB preview, so about 4.5 MB each, 22 MB for five.

### Cube data (`*.cube.f16`)

Little-endian float16, RGBA (A = 1), linear RGB in Rec.709 primaries, scene-referred (1.0 is not white, values go far above 1).
Order: for mip 0..8, for face 0..5, rows top to bottom, texels left to right, 4 halves per texel.
Mip m is `256 >> m` square (256, 128, ... 2, 1), 9 mips. Mip 0 is the mirror image; values are clamped only at 65000 (float16 range), never otherwise.
Upload as a 6-layer 2D texture (`rgba16float`, `mipLevelCount: 9`, view `dimension: "cube"`), one `writeTexture` per (mip, layer);
`writeTexture` has no 256-byte row alignment rule, so rows can be tightly packed (`bytesPerRow = size * 8`).

Face order is `+x, -x, +y, -y, +z, -z`, the WebGPU `texture_cube` layer order and its sampling convention
(`textureSample(cube, samp, dir)` with the eye-space direction as is, no flips). For a face texel at column i, row j of n:
`a = (i+0.5)/n*2-1`, `b = (j+0.5)/n*2-1`, direction is
`+x:(1,-b,-a)  -x:(-1,-b,a)  +y:(a,1,b)  -y:(a,-1,-b)  +z:(a,-b,1)  -z:(-a,-b,-1)`.

### Eye space

`+y` up, `+z` out of the eye toward the viewer, `+x` completes a right-handed frame. Cube lookups take directions in this frame, so
the bench's rotation slider is a rotation of the lookup direction about `y` (rotate by `-angle` to turn the world by `+angle`).
The preview PNG is what an observer at the origin sees looking along `+z` with `+y` up: image centre is `+z` (toward the viewer),
image left is `+x`, image right is `-x`, top is `+y`. The photo is not mirrored.
Equirect to direction: `phi = (0.5-u)*2pi`, `theta = v*pi`, `d = (sin t sin p, cos t, sin t cos p)`.

### Roughness per mip

Mip m is the environment convolved with a spherical Gaussian (von Mises-Fisher) lobe about each texel's direction:
`w(d) = exp((cos(angle) - 1) / sigma^2)`, normalised, where `sigma` is the lobe's angular standard deviation in radians:

`sigma(m) = 0.01 * 2^m` for m >= 1 (0.02, 0.04, 0.08, 0.16, 0.32, 0.64, 1.28, 2.56 rad) and mip 0 is unfiltered.
Shader: `mip = clamp(log2(sigma / 0.01), 0.0, 8.0)`, then `textureSampleLevel(cube, samp, dir, mip)`; trilinear interpolation between
neighbouring mips is accurate because sigma doubles each mip. `sigma` for a surface blur of half-angle `t` radians is about `t`;
for GGX roughness `r` (alpha = r\*r) a fair match is `sigma ~ alpha` for the specular lobe's width about the reflection vector.
The same numbers are in the JSON as `mipSigmaRadians`.

### Diffuse: SH irradiance

`sh.radianceCoefficients` is 9 RGB triples `L_lm` = integral of radiance times the real SH basis `Y_lm`, order `l*l + l + m`
(L00, L1-1, L10, L11, L2-2, L2-1, L20, L21, L22), basis in the eye frame (x, y, z as above):
`Y00=0.282095`, `Y1-1=0.488603 y`, `Y10=0.488603 z`, `Y11=0.488603 x`, `Y2-2=1.092548 xy`, `Y2-1=1.092548 yz`,
`Y20=0.315392(3zz-1)`, `Y21=1.092548 xz`, `Y22=0.546274(xx-yy)`.
These are radiance coefficients, not yet cosine-convolved. Irradiance E(n) (units of radiance times pi; a white Lambert surface
reflects `E/pi`) is the Ramamoorthi and Hanrahan 2001 formula, n a unit vector:

```wgsl
fn irradiance(L: array<vec3<f32>, 9>, n: vec3<f32>) -> vec3<f32> {
  return 0.429043 * L[8] * (n.x*n.x - n.y*n.y) + 0.743125 * L[6] * n.z*n.z + 0.886227 * L[0] - 0.247708 * L[6]
    + 2.0 * 0.429043 * (L[4]*n.x*n.y + L[7]*n.x*n.z + L[5]*n.y*n.z)
    + 2.0 * 0.511664 * (L[3]*n.x + L[1]*n.y + L[2]*n.z);
}
```

Computed from the unclamped 2k map, so suns count in full. The bench rotates the world by rotating `n` the same way as the cube lookup.

### Statistics and exposure (JSON)

`meanRadiance` (RGB) and `meanLuminance` (Rec.709) are solid-angle weighted over the sphere; the mean irradiance over all normals is `pi * mean`.
`maxLuminance` and `maxComponent` are the brightest texel (the sun or lamps). `exposureScale = 1 / meanLuminance` brings every
environment to mean radiance luminance 1.0, so the mean diffuse irradiance matches across the five.
Multiply cube samples and SH by it. `maxLuminanceAfterExposure` shows how hot the highlights are after that: a night street
scales up a lot, so tone-map before display or its lamps will clip.

### Sparkle

No clamp is needed: each rough mip is an area-filtered, deterministic convolution (taps spaced a quarter of sigma apart on a source
equirect whose texel matches that spacing, or every texel of a source about sigma/6 wide for the big lobes), not random sampling, so a one-texel sun cannot twinkle.
The selftest checks that no texel in mips 1 to 6 exceeds 3 times its 3x3 neighbourhood mean (worst seen about 1.1).

## Selftest

`--selftest` checks: a constant environment gives constant mips (error under 1e-4), `L00 = L*sqrt(4pi)` and `E(n) = pi*L`;
a single bright texel lands on the face and texel that the Vulkan/WebGPU cube lookup rule gives (within 1 texel, 9 directions)
and the SH irradiance is larger toward it than away; a small Gaussian blob becomes the stated lobe with the stated sigma at mips 1 to 5
(within 8% where the lobe is above 5% of its peak); gradient per unit angle falls at every mip on a real map; and no sparkle texels.
It also writes `+z` face dumps (mips 0, 3, 5) of the first real environment to `data/raw/eye/env/selftest/`.

# Iris and sclera maps

Both need numpy and Pillow, read and write under `data/raw/eye/` (git-ignored), and `npm run build-eye` publishes the outputs to `public/data/eye/`.

## Iris relief: `deriveIrisRelief.py`

```bash
python3 -I packages/eye-bench/scripts/deriveIrisRelief.py   # about 45 s, deterministic; then npm run build-eye
```

In: `data/raw/eye/iris/polar_filled.png` (from `iris_unwrap.py`), a polar strip: column = angle, row = true radius 2.00 to 5.62 mm.
Out: `polar_relief.png` beside it, RGB de-lit, alpha = relief. Relief is log luminance less its 0.25 mm blur, so pigment is not height;
dark structure sunk up to 0.15 mm (crypts, furrows), bright cords raised up to 0.05 mm, the collarette traced per angle and raised 0.09 mm,
zero mean round every ring. Height being the photo's own brightness, the RGB is divided (linear light, neutral) by the shading the shader
gives that relief (normal tilt, self-shadow march) under the photographer's light as measured off the catchlight (55.6° off axis, 18.2°
half-width), averaged over the light's azimuth since the photo shows no light-fixed asymmetry: lit like the photo, the bench gives the
photo back. It takes up to 31 % (1st percentile) off crypt walls and nothing off the ridges; the shader constants it mirrors are pinned
by `eyeIrisRelief.parity.test.ts`, so rebuild the map when they change. The renderer stretches the strip radially onto the model, first row at the rest pupil (2.01 mm), last at the
iris root read off the GLB (6.65 mm), a factor 1.28. The last ~0.5 mm of the photo is limbal haze with scleral vessels, not stroma,
and lands under the limbus. The alpha encoding is mirrored in `eye/corneaFragment.wesl` (parity test).

## Sclera vessels: `growScleraVessels.py`

```bash
# about 3 min; --seed, --size; needs the nerve's rings from a whole_eye.py build (--nerve, default its -nerve.json)
python3 -I packages/eye-bench/scripts/growScleraVessels.py
```

Out: `data/raw/eye/sclera/sclera_disc.png` and `nerve_sheath.png` + `nerve_sheath.json`; `npm run build-eye` copies them into
`public/data/eye/`. The disc map holds two layers. RGB is the deep albedo: each deep vessel's blood absorption seen from its depth through
the sclera's measured scattering (deeper is softer and bluer), a few venous ones darker. Alpha is the superficial (conjunctival) vessels'
bulge, which is also their blood: `eye/sclera.wesl` lays them sharp over the deep layer, which it reads further along the refracted view
ray, so the two slide over each other. No vessel stops short (a free end tapers, one at the limbal ring dives out of sight, one that meets
another runs into it). Every blur is in mm on the globe and the white's mottle is noise in space, so the back pole has no pinch. The
sheath map is one layer: its vessels all in RGB, alpha its relief. The tear film's sway is analytic, in `eye/sclera.wesl`. The disc map
is a disc round the optical axis (radius = polar angle about the globe centre / 2 pi), so the shader maps by position, not mesh UVs. 4096 texels across puts 0.019 mm in a texel at the front, enough for the
finest 0.02 mm vessels.

Behind, every vessel ends where a real one does. The conjunctival trunks come over the fornix (7 to 14 mm behind the limbus); behind it
the episclera is sparse: four vortex veins (one per oblique quadrant, ~6 mm behind the equator) each show their oblique canal deep in
the sclera, a cut stub and the episcleral veins draining into it; round the nerve the short posterior ciliary arteries pierce the sclera
in a ring, the two long ones further out on the horizontal meridian, then run on deep toward the ciliary body. The arteries arrive along
the nerve's sheath, so they are grown on it (`sheathVessels.py`, on the sheath's surface from `nerveSheathChart.py`) and drawn into
both maps. `nerve_sheath.png` is the dura: the sclera map's encoding in its own chart, a function of position (angle round a fitted
axis inside the nerve, and t − ρ along and off it, which runs on over the foot onto the globe), its numbers in `nerve_sheath.json`.
It holds the sclera's white and vessels round the foot and the dura's off-white with fibres along the nerve beyond, so the two maps
agree where the materials meet. A build first writes the rings (`whole-eye-de98-nerve.json`), so a fresh setup is build, grow, build.

## Retina map: `buildRetinaMap.py`

```bash
# 1. download the HRF healthy set (~21 MB, CC BY 4.0) into data/raw/eye/retina/src/hrf/ and unzip it there:
#    healthy.zip -> images/, healthy_manualsegm.zip -> manual/, healthy_fovmask.zip -> mask/, plus optic_disk_centers.xls
#    URL: https://www5.cs.fau.de/fileadmin/research/datasets/fundus-images/<file>; see src/hrf/SOURCE.md
#    and the OCTA-500 labels for the relief: data/raw/eye/octa500/extracted/Label/ (GT_Layers, GT_LargeVessel; NOTES.md there)
# 2. build (about 90 s; numpy, Pillow, scipy, scikit-image; matplotlib for the statistics and relief proofs)
python3 -I packages/eye-bench/scripts/buildRetinaMap.py --proofs <dir> [--proof-prefix P] [--seed S] [--baseline <old retina_disc.png>] \
  [--baseline-material <old retina_material.png, its retina_disc.json beside it>]
```

One real photograph, HRF `03_h`: a healthy **right** eye, matching the model, which puts the disc at +x (nasal); the photo is not
mirrored. Inside the photographed region everything is the photo's; past it, to the ora, the map is generated from the photo's own
statistics and says so (`retina_disc.json`, `retina_vessels.json`).

| Script                   | Does                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `buildRetinaMap.py`      | samples the photo onto the map, composes the surround, writes every output                                                                     |
| `retinaMapGeometry.py`   | the retina ellipsoid, the camera (pixel ↔ ray ↔ retina point), the map projection, image helpers                                               |
| `retinaVesselGraph.py`   | the real vessel tree from the experts' mask: skeleton, widths, forks vs crossings, artery / vein / unknown                                     |
| `retinaVesselLook.py`    | how a vessel looks in this photo (median cross-section per kind and width), measured, then drawn                                               |
| `growRetinaVessels.py`   | the vessels the data limit cuts, grown on to the ora by space colonisation, at the measured density                                            |
| `retinaFundusTexture.py` | the photo's mottling, measured (spectrum, colour covariance) and synthesised as random-phase texture                                           |
| `retinaMaterial.py`      | the material: the photo's flash divided out per channel, the disc's clipped red rebuilt, vessel optical depth and oxygenation; encode / decode |
| `retinaRelief.py`        | the inner surface's relief: an OCT's foveal pit and ridges over the larger vessels, height and normals                                         |
| `retinaMapProofs.py`     | the `--proofs` images                                                                                                                          |

**Out** (`data/raw/eye/retina/`):

| File                  | What                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `retina_disc.png`     | 4096², RGBA8: the photo's colour as lit by its flash (sRGB, one luminance flat field), alpha = vessel coverage                                |
| `retina_material.png` | 4096², RGBA8: RGB = vessel-free fundus **albedo**, A = vessel optical depth `d`                                                               |
| `retina_relief.png`   | 4096², RGBA8: R = vessel oxygenation share `s` (artery 1, vein 0, 0.5 off vessels and for unknown kind), G B = shading normal x y, A = height |
| `retina_disc.json`    | every number below: mapping, real-data limit per degree of azimuth, texture, vessel counts, `material` decode                                 |
| `retina_vessels.json` | the vessel graph, real and grown, per vessel                                                                                                  |

**Mapping.** A disc about the retina ellipsoid's centre `C = (0, 0, -12.96)` mm (semi-axes 11.29, 11.29, 10.04; `whole_eye.py`),
azimuthal equidistant from the back pole, `EDGE = 112°` at the rim (the ora is at 110.25°, the GLB retina's largest angle). Seen from
inside the eye looking at the back wall: +x right, +y up, the fovea at the centre texel, the disc to its right.

- 3D point P → uv: `d = P - C`, `psi = atan2(length(d.xy), -d.z)`, `uv = 0.5 + 0.5 * (psi / EDGE) * vec2(d.x, -d.y) / length(d.xy)`
  (`v = 0` is the top row, as WebGPU samples it). It reads direction only, so it holds on the mesh past 75°, where the GLB retina
  leaves the ellipsoid by up to 0.26 mm. Note the sclera map's v runs the other way (+y down); this one is +y up.
- uv → P: `s = 2 * (u - 0.5)`, `t = 2 * (0.5 - v)`, `psi = length(s, t) * EDGE`, `phi = atan2(t, s)`,
  `n = (sin psi cos phi, sin psi sin phi, -cos psi)`, `P = C + n / sqrt((sin psi / 11.29)^2 + (cos psi / 10.04)^2)`.
- Not the mesh UVs: those are arc length along the profile (`whole_eye.py`), a different radial scale.
- Fovea: centre texel, psi 0 (the model's assumption; the real fovea sits ~5° off the optical axis). Disc: texel (2489, 2004),
  psi 24.24°, phi 5.7° (above the horizontal): the model's disc marker has the same psi (24.16°) but sits on y = 0, ~0.44 mm lower.

**Photo to retina.** Each photo pixel is a visual angle, equidistant about the image centre (60° across the fitted image circle,
the CF-60UVi's field), rotated so the fovea's ray is -z, then carried through Le Grand's second nodal point (z = -7.51 mm) to the
ellipsoid. At the fovea 1° = 0.270 mm; a map texel is 9.6 µm, a photo pixel 5.0 µm (the photo is prefiltered to the texel).

**What is real.** The photograph covers psi 30.6° (below the fovea, where the frame crops it) to 46.6° (temporal); it is used in full
up to 2.5° inside that limit (`realData.limitDegByAzimuth`) and fades out across those 2.5°. Full-weight texels are the photo's,
byte for byte (`--baseline` proves it). Past the limit: a fill that continues the edge ring's colour per direction (median over
4.5-8° inside the limit, past the dark rim), times a random-phase texture with the photo's measured spectrum and colour covariance,
with the cut vessels grown on (generated: no feature is copied). Across the fade the photo's own low frequencies (its dark rim) are
traded for the fill's, so no line is left.

**`retina_disc.png`** is the photo as its flash lit it: flat-fielded by one luminance gain (vessel-free background over 200 px,
macula and disc left out), so the camera's colour cast stays. Specular light the camera caught is baked in (the inner limiting
membrane's sheen, the foveolar reflex, vessel wall reflexes). **Alpha** is vessel coverage: the HRF experts' mask times the
real-data weight, plus the drawn vessels (real up to the cut, grown past it) times the rest.

**Material** (`retina_material.png` + `retina_relief.png`): what the tissue reflects, for any light, and its relief. Two texture
reads; both are data, so load them linear and without premultiplying alpha:

```
albedo = albedoScale * srgbToLinear(material.rgb)       // per channel, json material.decode
d      = material.a * dMax                               // G-band absorbance units
s      = relief.r
reflectance = light * albedo * exp(-d * (s * OXY + (1 - s) * DEOXY))   // OXY, DEOXY: json material.constants
n.xy   = (relief.gb * 255 - 128) / 127 * normalScale     // tangent space, see Relief
n.z    = sqrt(1 - dot(n.xy, n.xy));  normal = n.x * t + n.y * b + n.z * N
height = (relief.a * 255 - heightZero) * heightStepUm    // um, + toward the vitreous
```

`retinaMaterial.reflectance` is the reference; the shader mirrors it. The albedo is the photo over its flash, one smooth field per
channel (a degree-6 log-polynomial over the image circle, fitted on vessel-free background with the macula, the disc and clipped
pixels left out), so the camera's colour cast and chromatic vignetting go, then scaled so the background's median is the anchor.
The surround is composed in albedo, so the photographed region leaves no footprint under any light (proofs `-relit-white|warm|cool`,
`-seam-relit`). Re-lit by its own flash the material gives back the photo to 1.1 / 1.8 / 4.0 % rms (R G B; vessel texels
2.7 / 4.5 / 11 %, the one-parameter vessel model), the rebuilt disc left out (there the photo is clipped); edge ring to fill 2-5°
outside, per 45° sector: R 0.97-1.01, G 0.93-1.05, B 0.97-1.06.

**Disc red, rebuilt (not measured).** The photo's R is clipped (byte ≥ 250) on 2 % of its pixels, 75 % of them in the disc, where
G and B are not: divided by the flash, the disc came out with G > R (cyan at true exposure). Within 1.25 disc radii, R is rebuilt as
the lower of G × R/G and B × R/B, local ratios of the unclipped, vessel-free neuroretinal rim 2-16 px from the clip and inside
0.85 disc radii (R/G 1.49, R/B 3.65 median; 1.67 / 3.82 in the cup), smoothed over 8 px and filled inward coarse to fine
(`retinaMaterial.unclip_red`), never below the clipped value, blended over 3 px. The disc's outer band (R/G ~2.2) and the
peripapillary retina (2.6-3.2) are left out of the ratio: they would make the cup pinker than the rim. Disc texels with G > R:
24.7 % → 0. The R `albedoScale` rises 0.0839 → 0.265; outside the rebuilt texels decoded albedo is unchanged to 1 LSB except 3.5 k
texels within 41 texels of the disc, 99 % of them vessel texels (their albedo is inpainted from around them). Sidecar:
`material.discRedRebuilt` (ratios, pixel and texel counts). Clipped specks elsewhere stay as measured (R a lower bound).

|                | Measured (this photo)                                                                          | Assumed                                                                                                                                                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Albedo pattern | relative albedo: macula, disc, mottling, vessels                                               | background uniform at > ~4°: its large-scale colour is taken as the camera's                                                                                                                                                                         |
| Albedo level   |                                                                                                | median background R G B = 0.06, 0.015, 0.008 (ranges 0.03-0.10, 0.007-0.03, 0.003-0.015): within van Norren & Tiemeijer 1986 (0.1 % at 419 nm, 10 % at 711 nm); the per-band values are not from a cited table. It sets the material's white balance |
| Vessels        | `OXY` / `DEOXY` shapes: median absorbance of the photo's own arteries and veins; `d` per texel | `s` from the artery / vein call per tree (`retinaVesselGraph.py`)                                                                                                                                                                                    |
| Disc           | G and B albedo; R where unclipped                                                              | R where the photo clipped it: rebuilt from the rim's R/G, R/B (cup as pink as the rim, likely paler in truth)                                                                                                                                        |

A physical split (melanin + choroidal blood under a grey base) was tried and rejected: re-rendered it missed the photo by 19 / 3 / 24 %
with negative blood, because half its off-model residual is the flash's colour (smooth, not radial) and the rest JPEG noise in the
dark G and B channels (bytes 44 and 32 at the median), which a per-texel pigment fit cannot hold. A flash whose colour may vary
with radius only was tried too: it left a G/B crescent round the disc (nerve fibre sheen or a decentred pupil, view-dependent
either way) as a 35 % colour patch across the photographed region, so the flash's colour is free.

**Relief** (`retinaRelief.py`; `retinaMaterial.shading_normal` is the reference decode). Height in µm above the model's smooth
ellipsoid, + toward the vitreous, the sum of:

- **Foveal pit**, real: OCTA-500 subject 10334 (normal right eye, 31 y), retinal thickness ILM to Bruch's membrane (BM taken as
  the smooth eye wall, which also cancels the scan's own bow, 25-45 µm at the centre), the subject's own vessel bumps cut and
  filled, smoothed over 50 µm, less a plane fitted on the 1.25-1.45 mm ring, faded to zero across 1.05-1.45 mm (a circle inside
  the 3 mm square scan: no square edge). Depth 108 µm (rim crest 327 µm thick to 219 µm at the centre), rim to rim 2.1 mm, steepest
  12° (azimuth median; 13.5° locally); the 122 adult normals of the set: depth median 135 µm, p10-p90 105-159. Another person's eye
  than the photo, so not registered: its pit is centred on the map's fovea, A-scan axis nasal = +x, low B-scan = up (device
  convention, unverified), lateral scale the device's nominal 9.87 µm per A-scan (axial length unknown, ~±10 %).
- **Vessel ridges**: over each vessel of the graph (`retina_vessels.json`; real and grown), height `0.075 × calibre`, profile
  `(1 - (d/w)²)²` (half maximum at 0.54 w), so the flanks are at most 6.6° for any calibre. The fraction is measured here, not
  quoted: the thickness bump over OCTA-500's `GT_LargeVessel` in the 122 adult normal 3 mm scans is 0.053-0.097 × the lumen width
  per band (45-120 µm), 0.075 fitted through the origin, half maximum at 0.5-0.8 w; below ~45 µm nothing measurable, so ridges fade
  in over 35-50 µm. The mask's widths are cleaned first (smoothed along each vessel, ends held, junction blobs dropped), or every
  junction would raise a dome. No literature figure was found: Huang's group (IOVS 2016, "Glaucoma increases retinal surface
  contour variability") reports only that larger vessels stand proud near the disc and sink further out, so the macular fraction
  likely understates the ridges near the disc.
- **Disc**: flat (its cup is in the mesh; no sourced shape for the rim's nerve-fibre swell). **Fine texture**: none (no data).

Tangent frame (sidecar `material.relief`): `N` the unit normal into the vitreous (toward a viewer inside the eye), `t` the unit
tangent of increasing u (map +x, right as seen from inside), `b = cross(N, t)` (map up, decreasing v). Normals are the first-order
normal of the surface displaced by the height, its slope taken through the metric of the map's texel steps (mm per texel varies
across the projection), so angles are true. 8-bit: `normalScale` 0.24 gives 0.108° per step; sloped texels carry ±1 step of
triangular dither, so gentle slopes do not band; height 0.45 µm per step, byte `heightZero` = 0 µm exactly.

**Proofs** (`--proofs DIR`, prefix `retina` by default): `-map`, `-centre`, `-check` (data limit, ora, disc), `-seam` (1:1 across the
limit), `-model-vs-photo` (vessel look), `-graph` (real and grown vessels), `-wrapped` (the map on the ellipsoid), `-periphery`,
`-statistics` (real vs grown density, forks, widths), `-params` (albedo | d | s), `-relit-white|warm|cool`, `-seam-relit`,
`-refit-vs-photo` (photo | material under its flash | difference x4), `-illumination` (the flash per channel), `-unchanged`,
`-disc-before-after` (with `--baseline-material`: the disc at true exposure, white light, the gain that puts the background at 18 %
grey and a quarter of it, earlier | this material);
relief: `-height` (µm, colour bar), `-grazing` (white light 20° above the surface from +x and from +y, whole map), `-relief-crops`
(1:1 at fovea, disc and a seam azimuth, both lights), `-profile` (map height through the fovea vs the OCT's raw ILM and BM).

**Sources.** HRF image database, healthy image `03_h` with its expert vessel mask, FOV mask and disc centre (Budai et al. 2013;
Odstrcilik et al. 2013), CC BY 4.0: credit "HRF database, FAU Erlangen-Nürnberg" wherever the map ships. Reflectance range:
van Norren D., Tiemeijer L. F. "Spectral reflectance of the human eye", Vision Res. 26:313-320 (1986). Relief: OCTA-500 (Li M. et
al., IEEE Trans. Med. Imaging 2020; CC BY 4.0 as stated by the authors; layer and vessel labels, `data/raw/eye/octa500/`).

# Tissue map: `buildTissueMap.py`

The eye's meridian section as one 512 x 1024 RGBA8 PNG over (r = distance from the optical axis, z along it),
25 um per texel, for the cut-through views: which tissue a point inside the eye is in, how deep, and how far
from the nearest border. The eye is taken as a solid of revolution; the optic nerve, disc and muscles are not in it.

```sh
P=/Users/rulkens/miniconda3/bin/python S=packages/eye-bench/scripts R=data/raw/eye/rloct
$P -I $S/buildTissueMap.py $R/renders/whole_de98.png.profiles.json $R/whole-eye-de98-shell.glb data/raw/eye/tissue  # ~20 s
$P -I $S/tissueMapProofs.py data/raw/eye/tissue $R/renders/whole_de98.png.profiles.json $R/whole-eye-de98-shell.glb <out dir>
```

- Shapes: the profiles `whole_eye.py` writes beside its render (the arrays its meshes are built from), so re-run
  this after every model build; the limbus ring comes from the GLB (`eyeGlbSection.py`), the ciliary line from the
  profiles' `ciliary` floor (the processes stand on it; their insides come from the mesh's back faces through a cut).
- Layers the model does not have (retina, choroid, the sclera's inner face, lens nucleus, zonule): `tissueAnatomy.py`,
  each table with its source. Behind the ora the sclera takes whatever the model's wall leaves after choroid and retina.
- Channels and tissue ids: the PNG's sidecar `tissue-map.json`. R is never filtered; alpha is data, decode
  without premultiplying (as for the iris map).
- Proofs (`tissueMapProofs.py`) draw the map the way a shader reads it, and cut the GLB at four meridians to
  measure where the map and the meshes part.

# Blender reference: `blender/`

A Cycles ground truth to hold the browser look against, built by script only: the `.blend` is a build output, never edited by hand.
Needs Blender 5.2 (`/Applications/Blender.app/Contents/MacOS/Blender`); always pass `--factory-startup` so no user add-on loads.

```bash
B=packages/eye-bench/scripts/blender W=data/raw/eye/rloct
# build (about 10 s): the GLB first, then the reference; writes $W/whole-eye-de98.blend, $W/whole-eye-de98-shell.glb and the preview pngs
Blender --background --factory-startup --python $B/whole_eye.py -- \
  $W/sample/de9804546cbe_007_point_cloud.npy $B/fit_de98.json $W/whole-eye-de98.blend $W/renders/whole_de98.png
# the bench loop (about 6 s): the same, ending in export-only, writes only $W/whole-eye-de98-shell.glb (no renders, no .blend)
# for a viewer that links the .blend (about 7 s): the same, ending in no-render: the GLB and the .blend (swapped in whole), no renders
# apply a bench link (full URL, ?query or bare keys), render Cycles (about 30 s at 1600x900, 128 samples on Metal) or Eevee
Blender --background --factory-startup $W/whole-eye-de98.blend --python $B/apply_bench_link.py -- \
  '?yaw=45&pitch=0&dist=60&pupil=2&env=lebombo&envrot=0' --render $W/renders/yaw45.png [--engine eevee] [--size 1600x900] [--samples 128] [--save]
```

`--render x.png` writes `x.exr` (linear) and `x.png`, tone-mapped as the bench presents (exposure 1, `applyAces`, sRGB). `--save` keeps
the link in the `.blend`. Shoot the same link in the bench with `npm run shot -- '?<link>&ui=0#' --url <bench> --dpr 1`: same framing.
The browser reads `whole-eye-de98-shell.glb` (`npm run build-eye`): one node `outer shell` with primitives cornea and sclera, which
share their limbus-ring positions and normals exactly, then the optic nerve sheath and the nerve's cut; the other parts are nodes of
their own. In the `.blend`, `whole eye` and `section (half)` each hold `globe`, `anterior`, `retina` and `muscles`; `rig` holds the
eye frame and the cameras.
`check_glb_normals.py <glb> 'outer shell'` prints the normals the browser shades with (first primitive).

**Live view.** To watch rebuilds without losing your viewport, open the model through a linked viewer file (the builders never write it):
`Blender --python $B/live_view.py -- $W/whole-eye-de98.blend $W/whole-eye-de98-viewer.blend` (the first run builds the viewer, later runs
open it). A timer reloads the library about a second after the model `.blend` stops changing; camera, layout and shading stay (the viewer
is never reloaded), new collections appear and vanished ones are unlinked. Save your view with Ctrl+S in the viewer; selection and edits
to linked objects are not kept.

**Back of the globe** (modelled from published dimensions; no open scan exists). The sclera and the optic nerve are one tube of
24-vertex rings: circles about the optical axis to the ora, then circles whose centre slides (in direction space about the globe
centre) onto the disc the retina map places (`retina_disc.json`) while they shrink round it, each vertex put on the measured
profile, so only the parametrisation differs from a surface of revolution; the rings run on as the nerve's foot (a soft fillet, the
cage left unfitted there), an S-bent tube to the orbital apex, and its cut (a ring, then a 6 x 6 quad grid: the nerve in its
sheath). The retina's rings are the shell's, one wall deeper, and run on into the disc's cup. Spacing and slide speed are set so
quads stay within about 2:1 on the short nasal and the long temporal side. Six extraocular muscles (`medial/lateral/superior/inferior rectus`, `superior/inferior oblique`) are their own
ribbon cages swept along a real orbit's measured centre lines (BodyParts3D, measured into
`data/raw/eye/reference/muscle-measurements.json`, which the build reads; no reference geometry is copied), scaled to this globe,
cut back to the published insertions and laid, ring by ring, on the globe and on the muscles under them; `annulus of Zinn` and
`trochlea` are small ring cages. Every number and its source sits beside it in `whole_eye.py`. The hidden `section (half)`
collection is the nasal half (x ≥ 0) of every part, cut on cage edges at the vertical plane through the optical axis; the shell's
and the retina's rings slide off that plane, so theirs is their subdivided surface cut at it; muscles crossing it are cut on their
faces' centres, so their cut is stepped.

**Frames.** Every object hangs under the empty `eye frame (+y up, +z out)`, a +90° turn about x: its children's coordinates are the
eye frame (the GLB's and the browser's), and Blender's Front view is the bench at yaw 0. The camera is parented to it too, so its
transform reads in eye-frame mm. Worlds turn the lookup by `90° − envrot` about Blender z: Blender's equirect has +x at its centre,
the bench's eye +z (Blender −y); at envrot 0 a panorama from the eye centre matches `<id>.preview.png`, upright and not mirrored.

**Shared with the browser.** The model (the GLB's meshes), `polar_relief.png` and `sclera_disc.png` with their alpha decodings,
`nerve_sheath.png` through its chart (`nerve_sheath.json`; the sheath is shaded as the sclera, the collagen it runs into), the
retina's `retina_material.png` and `retina_relief.png` (`retinaFragment.wesl` in nodes: placed by position through the map's
projection, not mesh UVs; decode, blood shapes and projection read from `retina_disc.json` at build time; the relief normal in its
tangent frame, turned to face the viewer from either side; a plain diffuse, no gain, so a few % reflectance reads dark), the
pupil remap (constants in `eye_reference.py`), the indices, the limbus band, the bench camera (orbit, 30° vertical field) and the five
HDRIs at the bench's `exposureScale`. `tests/services/gpu/shaders/eyeBlenderReference.parity.test.ts` keeps the numbers in step.

The tissue materials are the browser's fragment shaders in nodes, on `tissue.wesl`'s light model as a Principled BSDF: albedo; the lobe's
blur in radians is GGX alpha, so roughness is its root; F0 gives the IOR, `(1 + √F0) / (1 − √F0)`; the wet film is the clear coat
(n 1.337, the film's 0.03 rad); anisotropy stretches the lobe across the fibres; relief heights are a bump in mm. Procedural detail
is the shaders' own: their value noise (one hash per cell corner, Blender's white noise for the hash) and Voronoi at the same cells,
periods and contrast, in eye-frame mm; only the random values differ, and the browser's fade of detail before it aliases is left out.

- Muscles (`muscleFragment.wesl`), one node group for the belly's slot and the tendon's: fascicles, bundles and tendon fibres round
  the section (UV v), belly to tendon over ±2.5 mm of the junction, then the `Sclera surface` group where the insertion melts. The
  fibre frame and melt are point attributes `fibre_mm` and `melt`, worked out as `muscleFibreFrames.ts` and `tendonMelt.ts` do (on
  the subdivided mesh, kept at the cage's vertices); Blender only shades the melt, the tendon keeps its shape.
- Trochlea and annulus of Zinn (`pulleyFragment.wesl`), the nerve's cut end (`nerveCutFragment.wesl`: fascicle cells F2 − F1 on
  the plane across the nerve, axis from the globe centre to the cut's centroid), the iris front's photo wrapped round the margin's
  roll to its waist, matte, its relief a bump at 0.3 of its slope (`iris.wesl` `stromaRadiance`), the pupil's edge reaching in by
  the photo's innermost ring (`pupilEdge`; the dilation group, from a baked 4096-sample reach image), the iris back's folds and
  furrows over the rest radius, off the roll (`irisBackFragment.wesl`).

**Deliberately different (physical where the browser is fast).**

- The cornea refracts through its real back surface (the mesh, n 1.376 to 1.336) where the browser uses a fitted conic; the tear film
  reflects with n 1.337, the stroma refracts with 1.376. The lens is one clear surface (1.386 in aqueous), no gradient index.
- The iris is a mesh. The `Pupil dilation` node group moves it with the browser's area-preserving map, solved forward by bisection
  (the build checks it against the TS map at 1 and 4 mm); the margin's roll moves rigidly, as the browser's torus does. Its relief is
  bump only (the browser adds parallax); its texture row is the rest radius stored before the move.
- The iris relief casts no shadows in Cycles, where the browser marches it toward the key light (`iris.wesl` `reliefVisibility`;
  the bench's "Iris relief shadows", `irisshadow=0` to compare like for like). A Bump node does not self-shadow, and true
  displacement would also tilt the shading by the whole slope, where both keep 0.3 of it because the photo holds its own shading.
- Cycles carries the light onto the iris through the cornea; the browser turns the stroma's normal out through the equivalent
  cornea (`stromaRadiance`), which gives the caustic's direction (the far side's crescent, the near side's shade) but not its
  concentration.
- The sclera scatters (Christensen-Burley, radius = Bashkatov's diffusion length per channel) instead of the browser's analytic
  terminator blur; the cornea and sclera are one object, `outer shell`: one subdivision surface in two material slots, so scattering and
  shading run through the limbus (two objects drew a dark ring there).
- The ciliary body's processes are geometry (`ciliary_body.py`), its material the twin of `ciliaryFragment.wesl` on the uv (height
  above the floor, mm behind the root); Blender's white noise stands in for the per-process hash, and a cut process shows no section
  (the browser paints the back faces as one).
- The iris back keeps the index against the aqueous it meets (1.40 / 1.336), where the browser's mesh view gives the pigment the
  reflectance of tissue in air (F0 0.03); the front is matte in both. The lens stays clear glass with the browser's yellow
  absorption (`lensBody.wesl` `LENS_ABSORPTION_PER_MM`, a Volume Absorption), no scattering body.
- Light: the HDRIs only. The bench's analytic windows (`env=analytic`) are not modelled; such a link falls back to `studio_small_09`.
  Nor is the bench's inside light (`light.wesl` `headlampIrradiance`): it exists only with the camera inside the eye, where no
  reference render goes.
- The bench fades the cornea out within 0.6 mm of the camera (`clip.wesl` `nearPresence`) so a camera passing through it sees
  no step; no twin here, since no reference camera comes that close. The lens needs no fade: from inside, its far face traces
  the view on, so crossing a face changes only the index the camera sits in.
- Bloom: the bench's bloom (the app's post pass, Passes > Bloom) has no twin here; compare against the reference with `bloom=0`.

**Eevee** (`--engine eevee`, about 10 s) is a quick look, not the reference: Cycles stays the truth. The clear surfaces link
their Material Output's Thickness to 0, which Cycles ignores (left unlinked, Eevee takes a sphere the object's size and the cornea
renders opaque). Eevee refracts once, through the cornea front, in screen space: the cornea back and lens are not seen, the iris
blurs a little, and from yaw ~80 the iris, hidden behind the sclera on screen, is lost. The eye's inside is lit by the whole world, so
the pupil shows the fundus dark red where Cycles has black; there are no caustics, the softbox's corneal reflection is faint, and the
iris lacks Cycles' dark rim. The wet film (the coat) shows faint or no softbox highlights in Eevee; Cycles shows them as the bench does.

# Ganglion cell (spike): `bakeGanglionCell.py`

The bench's cell scene (`?scene=cell`, packages/eye-bench/README.md) draws one human foveal ganglion cell from the HFseg1
electron-microscope data (cell 504403158273476825). **HFseg1 states no data licence: its inputs and the baked GLB are for local
look development only; never commit, sync or upload them.** The GLB lands in `public/data/eye/cells/` (git-ignored, in no manifest).

```bash
python3 -I packages/eye-bench/scripts/bakeGanglionCell.py  # about 3 minutes
```

`--internals` (default `data/raw/eye/cells/hfseg1-ganglion/`, git-ignored, copied there from the 2026-11-29 extraction) holds the
extracted meshes: `mesh_<id>_v.npy` / `_f.npy` (the cell's surface, nm), `nucleus/nuclear_envelope_<id>.ply`
(else `nucleus_<id>.ply`), `nucleus/nucleolus_<id>.ply` (optional) and `mito/mitochondria_<id>_filled.ply` (else the unfilled one,
whose hollow rings then stay open; box-local µm, the script adds the box corner). `--dense` (same default) holds `dense_v.npy` /
`dense_f.npy`. Needs numpy, scipy, scikit-image, and Blender 5.x for the decimation (`blender/decimate_cell_parts.py`, `--blender`
to point elsewhere).

What it does: the raw nucleus's volume centroid becomes the origin. Each part gets one of two surfaces, chosen in one table,
`SURFACE_OF` (the owner's ruling after a two-round trial, 2026-11-29):

- **Cell walls** (this cell, and the chain's bipolar, pedicle and ghost neighbours): voxel re-surfacing. The raw shell (holes and
  cavity linings) is marked into 0.15 µm voxels (0.3 for the ghosts), closed over 2 voxels, filled, kept as its largest piece,
  smoothed by a 0.6-voxel Gaussian and re-surfaced by marching cubes at the half level. Smooth, but up to half a voxel (0.075 µm)
  outside the raw surface: +22 % volume on the ganglion cell, +35 % on the bipolar, +20 % on the pedicle. The cleanup below,
  tried on the walls, tore the thin dendrites and pitted the see-through film round each mitochondrion.
- **Organelles** (nucleus, nucleolus, mitochondria, dense bodies): `meshCleanup.py` ("C2"), which moves no vertex until the
  last step: chunk seams welded (identical positions merged), doubled and zero-area faces dropped, faces on an edge shared by
  three or more cut out, holes of up to 60 edges capped; an inward-wound piece nested in another (a cavity) dropped, one meshed
  inside out flipped. Then a Taubin smoothing (no shrinking) takes the 50 nm section steps: eight passes in z alone, two in all
  three axes. Volume stays within 1 % of the data's. Mitochondrion pieces under `MITO_FRAGMENT_UM3` (0.002 µm³, 115 of 1,629,
  0.02 % of the volume) are segmentation fragments and dropped.

So the true-size organelles sit inside the fatter wall: no mitochondrion or dense-body vertex lies outside it (99 % of the
mitochondria's keep 0.24 µm from it); the nucleus crosses it on 0.65 % of its vertices, by at most 0.1 µm, where its own
segmentation runs past the cell's (the voxel-only bake before the trial did the same). Every piece is then wound outward. Faces within 12 µm of
the nucleus centre are `membrane`, the rest `dendrites` (the two meet open, edge to edge). Blender collapses each part to its
budget, and the GLB carries float32 POSITION and area-weighted NORMAL, uint32 indices, one untransformed node per part, in µm:
the format `parseEyeGlb` reads. Its vertices are numbered in the order the faces first use them (`face_ordered`): the welded
cleanup leaves them sorted by position, which slowed the bench's load-time tone pass.

## The chain that feeds it: `bakeGanglionChain.py`

The same cell with the one cone and one bipolar cell that feed it, in its own frame (`ganglion-chain.glb` + `ganglion-chain.json`
beside it; same licence rule). From the HFseg1 synapse graph: cone 504403158274415827 → flat midget bipolar (FMB, OFF)
504403158270893700, 20 synapses and the bipolar's only cone → the cell, 40 of its 47 bipolar synapses. None is proofread.

```bash
python3 -I packages/eye-bench/scripts/bakeGanglionChain.py  # about 4 minutes, byte-identical on a re-run
```

`--internals` and `--dense` default as `bakeGanglionCell.py`'s; `--chain` (default `data/raw/eye/cells/hfseg1-chain/`) holds `hfseg1_FMB_<id>_lod0.ply` and `hfseg1_LM_cone_<id>_lod0.ply` (CloudVolume `mesh.get(id, lod=0)`, µm) and
`synapses/{pre,post}_<id>.bin`: the synapse layer's unsharded relationship files (`rel_pre_synaptic_cell/<id>`, …), line
annotations whose point A is the presynaptic side. `--placement` (default `ref_v5.json` in `--chain`'s default) is the v5 block placement (block µm to the v2 frame: µm round
the pit, X nasal, Y inferior, Z deeper from the pit's ILM) with the modelled cone's sizes (`dims`); `--oct` the OCT sidecar.

The ganglion parts are `bakeGanglionCell.py`'s, renamed `ganglion<Part>`; the bipolar and the pedicle are surfaced as its membrane.
HFseg1 holds only the cone's pedicle, so its Henle fibre, soma, inner and outer segment are modelled (`kind: modelled` in the
JSON) by the v5 recipe: fibre from the pedicle's foveal end, soma 150 µm from the pit, segments from the OCT's IS/OS and RPE
boundaries there. The JSON's `eyeFromCell` is a rigid fit (rotation and 1/1000) to the exact map the OCT patch lays a scan
column by, over every part's vertices (so a reshaped cone moves it slightly); its residual is listed.

After a rebake, re-run the camera pivot's search (the pivot's parity test fails until its copy follows), whole envelope first,
then a refine round the best it prints:

```bash
python3 -I -u packages/eye-bench/scripts/searchGanglionPivot.py public/data/eye/cells/ganglion-chain.glb <current x y z>  # ~8 min, the refine ~4
python3 -I -u packages/eye-bench/scripts/searchGanglionPivot.py public/data/eye/cells/ganglion-chain.glb <current> 1.0 <best x y z>
```

Then copy the chosen point into `src/camera/data/ganglionPivotCellUm.constant.ts`, `eyeFromCell` into `src/layers/retinalCells/chain/data/eyeFromCell.constant.ts` (repo root),
and the fovea's new point into `blender/apply_bench_link.py`'s `FOVEA_POINT_MM`.

### The modelled cone: `modelledCone.py`

Real: the pedicle (HFseg1). Modelled: everything else, as one surface swept along one centreline and cut into the four parts
`coneFibre`, `coneSoma`, `coneInnerSegment`, `coneOuterSegment` (each part closes with a dome inside its neighbour, so they meet
without a step). The sizes are a human cone on the foveal slope (its segments sit 0.16 mm from the pit); the module's `SOURCES`
(copied into the JSON's `modelledCone.sources`) carry the citations, each constant names its source key.

- **Outer segment**: a slender rod, 1.3 µm across at the base narrowing to 0.8 at a rounded tip (~40 % taper, Borwein 1980).
  Its length is the eye's OCT, IS/OS to 0.5 µm short of the RPE (51 µm here), longer than histology's 25-45 µm (Yuodelis &
  Hendrickson 1986, Jonnal 2017), kept so it fills the drawn layer. A connecting cilium (0.25 × 1 µm, Spaide & Curcio 2011)
  bridges the gap to the inner segment at the rim.
- **Inner segment**: 32 µm from the ELM to IS/OS. The ellipsoid (outer 20 µm) swells to ~2.7 µm across (Scoles 2014: 3.0 µm at
  1°) and narrows to the cilium; the myoid is ~2 µm across and pinches slightly at the ELM (Spaide & Curcio 2011, Curcio 2011).
- **Soma**: an ovoid bead 7 µm long, 4.5 µm across, blunter toward the segments and drawn out into the axon. It hangs 19 µm
  inward of the ELM on a thin fibre, a displaced foveal nucleus (Curcio 2011: 0-20 µm). Its centre is the v5 landmark.
- **Henle fibre** (283 µm, 274 µm sideways): leaves the soma straight up, bends sharply, then runs nearly parallel to the ELM
  (a few degrees, Sjöstrand 2012) and joins the pedicle from the side, flaring from ~0.9 to 2 µm radius over its last 6 µm and
  ending 2 µm inside it. Its radius, swell, flare, sideways wander and its last 50 µm climbing ~4.5 µm into the pedicle are
  measured on four other LM cones' Henle stubs in the same block (45-60 µm each: radius 0.78-1.18 µm, ±15 % over 8-20 µm,
  flare 3.6 → 1.0 µm over 4-6 µm, ~5° to the ELM, wander 5-15 µm per 50 µm); none of their geometry is copied.

Depth: the block sits ~37 µm too deep in this eye (the donor retina is ~1.3× thicker), so the fibre keeps the donor's relation to
its pedicle and runs 27-33 µm above the ELM, within the drawn outer nuclear band, rather than diving from the Henle layer. The
wander, swell and cross-section harmonics are seeded, so a re-run is byte-identical.

Relief (`RELIEF_OCTAVES`): the real Henle stubs, voxel re-surfaced as the pedicle is, are rough by ~20 nm at 0.5 µm and
~33 nm at 1 µm (rms distance of each point from a quadric fitted over its neighbours within that radius facing within 45°;
the drawn facets split flat to 0.12 µm first, so a coarse mesh is measured as it draws); smooth modelled parts read as plastic
beside them. Every part but the cilium gets two octaves of seeded plane waves (0.66 µm at 46 nm rms, 1 µm at 28 nm), a
function of position so parts that meet share it, on rings 0.33 µm apart along and round: they measure 16-19 and 30-36 nm.
That takes the four parts from 3,664 to 44,484 triangles (1.1 MB of the chain's 14.0 MB); rings 0.25 µm apart carrying a 0.5 µm
wave match as well at 77,508.
The neighbours' cones (below) are the same recipe with their own seeds and sizes.

## Its neighbours: `bakeChainNeighbours.py`

Four more cone → midget bipolar → midget ganglion chains for context (`ganglion-neighbours.glb` + `.json`, same licence rule),
in `ganglion-chain.glb`'s frame (its origin read from `ganglion-chain.json`), so `EYE_FROM_CELL` places them too. Chosen from
the synapse graph's 146 chains (each bipolar's strongest cone, its strongest midget ganglion partner) by the chain's centre, the
mean of its three table somata: the two nearest the main chain's line on each side along the radial axis (x, -x to the pit).

```bash
python3 -I packages/eye-bench/scripts/bakeChainNeighbours.py  # a few minutes, byte-identical on a re-run
```

Input: `data/raw/eye/cells/hfseg1-neighbours/hfseg1_<type>_<id>_lod0.ply` (CloudVolume `mesh.get(id, lod=0)`, µm; these
segments carry LOD 0 only; ~17 MB downloaded, ~200 MB as PLY), the chain's `ganglion-chain.json` and the OCT sidecar.
Each cell is the chain bake's voxel surface at twice its voxel (0.3 µm, `SURFACE_OF`), decimated to 3k (cone foot), 5k (bipolar), 7k
(ganglion) triangles; one node per type over the four chains. No organelles, no synapse sites. None of the twelve cells is
proofread.

**Modelled cones.** HFseg1 holds each cone's foot and at most a stub of its Henle fibre (the block's edge cuts the rest); the
rest is modelled by the chain cone's recipe (`modelledCone.py` through `bakeGanglionChain.placed_cone`) and joins `neighbourCones`.

- Where the real cell ends: read in 1 µm slices back from the block's cut; slices narrower than 1.6 µm in radius are fibre.
  Chains 0 and 1 (pit side) have none, the cut goes through their pedicles: their fibre leaves the cut face as the chain
  cone's does, at the block's measured stubs' mean heading and radius. Chains 2 and 3 keep 15 and 37 µm of real
  fibre: the modelled fibre goes on from the stub's cut end along the stub's own heading (fitted over its last 10 µm) at its
  own radius (median), without the pedicle flare, ending 2 µm inside it; the stub already holds the last climb into its
  pedicle, so only the depth knots before that climb are used, less the stub's depth.
- Soma: off the fibre's start along the chain cone's heading (Henle fibres run side by side), 150 µm from the pit plus as far
  as the stub's root lies beyond the cut (one displacement for all five). Somata here are wider than the inner segments'
  spacing, so they stack in tiers: one that would overlap a soma placed before it moves down past it, keeping at least 2 µm
  of fibre above the ELM.
- Not copies: each cone's id seeds its wander, swell and cross-sections, and `varied_sizes` draws its sizes inside the
  published ranges: soma 6.3-7 µm long, ellipsoid 18-21 µm, inner segment 2.6-3.0 µm across, outer segment 1.2-1.5 µm
  across the base, ELM to soma 11-19 µm before any tiering. The outer segment's length is the OCT's at its own place.
- Low resolution: 6 sides a tube (the chain cone has 10, more under its relief) and no relief (a ghost draws only its rim), about 2,300 triangles a
  cone (69k in the file, 1.7 MB). The JSON's cone cells carry
  `modelled` (join, real fibre length, seed, sizes, the numbers the chain's `modelledCone` lists); their `triangles` and
  `volumeUm3` stay the real part's.

## Blender twin of the cell surfaces

There is no Blender cell scene yet (the reference covers the whole eye). One would rebuild the bench's tones and surfaces
(packages/eye-bench/README.md "Tones and surfaces") in nodes, at the same cells, periods and contrast; as for the eye, only the
random values differ, and the browser's fade of detail before it aliases is left out (Cycles supersamples).

- Point: Texture Coordinate → Object, the cell file's own µm.
- Tone per piece: Geometry Nodes, Random Value per island (`Mesh Island` → Island Index into the seed: "Random Per Island"),
  three values in [-1, 1] → a node group shifting OKLCH by L ±0.035, C ±15 %, h ±6° (convert through OKLab by its two matrices).
  The drift: a Noise or White Noise texture on the point at an 8 µm scale, the same three shifts. None on the nucleus or nucleolus.
- Nucleolus and dense bodies: two octaves of value noise (White Noise at the lattice corners, as the eye's tissues), cells
  0.3 µm / 18 nm (±30 / ±3 nm) and 50 / 22 nm (±5 / ±2 nm) → Bump.
- Synapse patches: a vertex colour attribute from the sidecar's 120 points (both ends of 60 contacts), 1 on the point and 0 at
  0.5 µm, darkening L by 0.14 and raising C by 40 %.

# Chromatin cube: `bakeChromatinCube.py`

The nucleus's chromatin (`chromatin=1`, packages/eye-bench/README.md) is one generated 1 µm cube, baked into
`public/data/eye/cells/chromatin-cube.bin` (git-ignored, in no manifest). **Not HFseg1 data**: the chain is generated and the
shapes come from CC0 PDB structures (1KX5 nucleosome, 6WG3 cohesin fragment, 8SSQ CTCF, 5FLM Pol II), so the file could be
hosted later; for now it stays local like the cell files.

```bash
python3 -I packages/eye-bench/scripts/bakeChromatinCube.py --scene <scene_data.npz> --meshes <meshes.npz>  # about 2 s
```

The inputs are the cube generator's own outputs, not the Blender file: `generate_chain.py` (1600 nm box, seed 1) →
`crop_cube.py` (the central 1000 nm) → `prep_scene_data.py` (`scene_data.npz`: nucleosome centres and frames, linker polylines,
machine placements) and `make_meshes.py` (`meshes.npz`: the machines' PDB surfaces and the nucleosome's 12 × 6.6 nm far
ellipsoid). Those scripts live with the cube's Blender scene (the eye-layer session's scratchpad `chromatin/`, with its
`rules.md` and `literature.md`), not in the repo. Needs numpy and scipy; byte-identical on a re-run.

What is real, statistical, generated: the shapes are measured (PDB); the counts are literature values (72 630 nucleosomes in
the µm³, 37 Pol II); the chain's path, its loops and every placement are generated by the rules in `rules.md`. Known gaps, kept
from the cube: too even and too sparse at the dense end (no 12–24 nm thick strands), cohesin only a fragment, Pol II beside the
DNA rather than on it.

Layout, little-endian (`parseChromatinCube.ts`): a 24-byte header (`'CHRM'`, version 1, cube side nm f32, items per chunk 64,
chunk count, kind count 4); per kind its half extents nm (4 × f32: the nucleosome, cohesin, CTCF, Pol II; a machine's from its
surface's principal axes); per chunk 8 × f32 (bounds min, a thinning offset in [0, 1), bounds max, 0: nm round the cube's centre,
padded by the largest item and linker reach); then 64 items per chunk, 9 × u32 each: centre (f32 × 3, nm round the centre), kind
(0 to 3, 255 an empty pad) with bit 8 set when it has an outgoing linker, its turn as a quaternion (snorm16 × 4, x y z w), the
linker's two ends from the centre (f16 × 6). Items are in Morton order, 64 a chunk, each chunk shuffled (seeded), so any prefix of
a chunk is a fair sample of it. A nucleosome keeps one outgoing linker; the 15 second ones (branches) are dropped.
