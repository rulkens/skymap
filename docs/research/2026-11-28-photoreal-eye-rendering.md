# A photorealistic eye: techniques, measured data and usable sources

Research for the `eye` Layer (the 10⁻² m rung of the powers-of-ten ladder): a human
eyeball in the app, seen from a few centimetres, with a pupil that dilates. The
owner's brief: photorealistic, not limited by the mesh renderer, and built on real
data and published techniques rather than a guess at what an eye looks like.

Three web surveys on 2026-11-28 fed this page: rendering techniques, measured anatomy
and optics, and datasets with their licences. Each claim carries a tag:

- **[V]** read in the primary source (paper PDF, slide notes, engine source or docs).
- **[S]** abstract, search snippet or secondary citation only.
- **[C]** our own arithmetic from sourced inputs.

Nothing here has been checked against a render yet. Treat the "what we would build"
sections as a proposal; the tables are the evidence.

## Summary

- **No captured eye dataset can be shipped.** Disney Research's eye capture, MetaHuman,
  Unity's Digital Human, Texturing.xyz and every biometric iris set forbid
  redistribution, open-source release or commercial use. What can ship: real macro
  photographs on Wikimedia Commons (CC BY, CC BY-SA), and geometry built from published
  measurements. A capture of our own would beat all of them for the iris, the vessels
  and a pupil series.
- **The production recipe is known and documented**: one surface with a modelled cornea
  bulge, a sharp specular tear layer over a diffuse iris and sclera, the iris looked up
  along the refracted view ray, a sigmoid limbus. It was built for faces at arm's
  length. At a few centimetres its weak points are a flat iris, baked iris lighting and
  a pupil that dilates by stretching a texture.
- **Capture work says real eyes differ from that recipe** in ways that show close up:
  the globe is not two spheres, the iris is a 3D surface that moves out of plane as the
  pupil changes, the limbus is not circular, and the cornea's refractive index varies
  per person.
- **Measured numbers exist for the shape and the optics** (schematic eye models,
  limbus and sag measurements, sclera scattering, iris pigment model, tear film). They
  do not exist for surface roughness or BRDF, iris relief depths, or the limbus's
  opacity profile; those have to be fitted by eye against reference photographs.

## 1. What a real eye does that a render must reproduce

| Effect | Cause | Source |
| --- | --- | --- |
| Iris appears magnified and shifted with view angle | Refraction at the air–tear–cornea surface | Jimenez 2013 [V] |
| Bright crescent on the iris side away from the light, shadow on the near side | The cornea focuses incoming light onto the iris | Jimenez 2012 [V] |
| Dark limbal ring that fades in side view | Same refraction, plus the width of the cornea–sclera transition; "if no light ray can reach the area in shadow, no view ray can reach it either" | Jimenez 2013 [V] |
| Mirror-sharp reflection on the cornea, wavy on the sclera | The tear-covered cornea is optically smooth; the conjunctiva is not | Jimenez 2013 [V]; Lam & Baranoski 2006 [V] |
| Blue and grey irises without blue pigment | Rayleigh scattering by 30 nm collagen fibrils in a lightly pigmented stroma | Lam & Baranoski 2006 [V] |
| Deeper vessels look bluer and softer | Subsurface scattering in conjunctiva and sclera | Bérard 2016 [V] |
| Bright line along the lower lid | Tear meniscus, about 0.25 mm high | Jimenez 2013 [V]; clinical values [S] |

## 2. Rendering techniques

### Cornea

- **Parallax offset** (Jimenez 2012): shift the iris texture by height × view vector.
  Trivial cost; "as you turn the camera to very grazing angles, the illusion starts to
  break" [V].
- **Refracted lookup** (Jimenez 2013, slides 231–233): refract the view ray once at
  the outer surface, follow it straight to the iris plane. The deck recommends it over
  parallax and gives the code. Anterior chamber depth "3.23 mm" from Lackner 2005 [V].
- **Unreal** does the same on one surface with a "distinct dome"; a mid-plane
  displacement map sets iris depth. Parameters: IoR 1.336, iris UV radius 0.14–0.15
  [V]. Epic says building an eye from scratch "is not recommended" [V].
- **Unity HDRP** models two layers: specular-only "surface fluids and cornea" (GGX,
  Schlick Fresnel from the IOR, default 1.4) over diffuse-only "sclera and iris (post
  cornea refraction)". It names the failure case with a parameter: `Iris Clamp Color`,
  "the color used if the refraction ray reaches the inside of the cornea" [V].
- **One refracting surface is enough.** Bérard 2014: "we found it sufficient to model
  the cornea as a single surface with a single medium" [V].
- **Specular.** A plain environment map "looks like a mirror"; real scleras show
  "sine-like distortions… They only happen on the sclera, whereas reflections on the
  cornea are perfectly sharp" (Jimenez). Their wetness normal maps "seen in close ups…
  [don't] appear to help" [V]. There is always tear fluid, so no authored gloss map [V].

### Iris

- **Production**: diffuse-only, with a precomputed lighting term. Jimenez precomputed
  the refracted irradiance by photon mapping into a 3D texture (128 slices of 256×256,
  one per light inclination) [V]. Unity's cheap caustic is commented "Totally
  empirical!"; its better one (the Enemies demo) reads a lookup table on the iris plane
  [V]. Unity's version that refracts the light direction is "way more expensive",
  "sometimes better, sometime not" [V].
- **Shadow maps fight this**: "don't render eyeballs into the shadow maps, or… render
  a mesh without cornea" (Jimenez) [V].
- **Physically based**: ILIT (Lam & Baranoski 2006) models the iris as anterior border
  layer, stroma and an opaque pigment epithelium, with melanin, haemoglobin and
  Rayleigh scattering; its simulated surface is "near-Lambertian" [V].
- **Shape**: CG treats the iris "as a planar disc, or as a cone to fake the
  refraction", but "the iris is a volumetric object with partially translucent tissue"
  (Bérard 2014) [V]. "Browner irises are smoother while bluer ones are more fibrous"
  (Bérard 2016) [V].
- **From a photograph**: François 2009 removes the corneal refraction from an iris
  photo and derives relief from brightness [S]. Bérard calls that a "bright-is-deep"
  heuristic [V]. It is the only published route from one photo to iris relief.

### Pupil

- **Size over time**: Pamplona, Oliveira & Baranoski 2009 give a static law (Moon &
  Spencer: D = 4.9 − 3·tanh[0.4(log₁₀ L − 0.5)] mm, L in blondels) and a
  delay-differential model of the light reflex. "Pupil constriction velocity is
  approximately 3× faster than (re)dilation" [V].
- **Pattern deformation, measured**: five volunteers at pupil diameters 3.70–8.81 mm,
  50 tracked features each. Features move "on approximately radial paths"; a feature's
  relative position between pupil edge and iris edge stays roughly constant [V]. That
  is the "rubber sheet" of iris biometrics.
- **Its limits**: Tomeo-Reyes et al. 2015: the rubber sheet is "not robust enough"
  because "the deformation of the iris tissue caused by pupil dilation is nonlinear";
  their orthotropic-shell model improved iris matching by 28–29% [V].
- **In 3D**: "the iris dilator muscle creates significant out-of-plane deformation as
  the pupil becomes larger", and it is "very person-specific" (Bérard 2014) [V].
  Bérard 2016 stores the deformation "discretized at four different pupil dilations",
  with no movement at the limbus [V]. OCT studies report iris volume falling from about
  44 to 38 mm³ on dilation [S].
- **Engines**: Unity's `CirclePupilAnimation` is a radial UV remap with the limbus
  fixed [V]; Unreal exposes `Pupil Scale` [V, docs only]. Neither changes relief,
  folds or the pupil's centre.
- **Texture consequence [C]**: with a 6 mm limbus radius, opening the pupil from 1.5
  to 4 mm radius squeezes the iris ring from 4.5 to 2 mm, a 2.25× compression. The
  reverse is a 2.25× stretch with no new detail, which is why Pamplona photographed
  the small pupil.

### Limbus, sclera, tear film

- **Limbus**: iris and sclera shaded separately and blended with a sigmoid (Jimenez,
  after Iskander 2006) [V]. Bérard 2016 stores a "limbus opacity mask" and finds the
  boundary non-circular [V].
- **Sclera**: wrapped diffuse or a diffusion profile [V]. Jimenez warns their sclera
  reflectance data came from "dead tissue" and is "not correct" [V]. "The blue channel
  of the sclera looks like a veins mask" [V].
- **Tear line**: separate meniscus geometry, with a blur of what lies behind it, which
  they found "important… for believable macro shots" (Jimenez 2013) [V].

### What capture shows hand-built eyes get wrong (Bérard 2014) [V]

- A real cross-section departs from the two-sphere model (their Fig. 12).
- Each eye shows "strong asymmetry"; left and right mirror each other.
- Corneal index fitted per eye: 1.362–1.381 across nine eyes.
- The limbus is a "non-circular", "semi-transparent" transition.

Newer neural work (EyeNeRF 2022, Khademi et al. 2026, Relightable Gaussian Codec
Avatars 2024) still keeps an explicit refracting cornea [V]. Eyelash shadows remain a
stated weakness even there [V].

## 3. Measured anatomy and optics

### Optical model

Escudero-Sanz & Navarro 1999 [V], recommended because its tables come from the
primary paper and give indices at four wavelengths. Radii and distances in mm; Q is
the conic constant.

| Surface | R | Q | Distance to next | Medium after |
| --- | --- | --- | --- | --- |
| Anterior cornea | 7.72 | −0.26 | 0.55 | cornea |
| Posterior cornea | 6.50 | 0 | 3.05 | aqueous |
| Anterior lens (pupil plane) | 10.20 | −3.1316 | 4.00 | lens |
| Posterior lens | −6.00 | −1.0 | 16.3203 | vitreous |
| Retina | −12.00 | | | |

| Medium | 458 nm | 543 nm | 589.3 nm | 632.8 nm |
| --- | --- | --- | --- | --- |
| Cornea | 1.3828 | 1.3777 | 1.376 | 1.3747 |
| Aqueous | 1.3445 | 1.3391 | 1.3374 | 1.336 |
| Lens | 1.4292 | 1.4222 | 1.42 | 1.4183 |

Axial length 23.92 mm [C]. The pupil margin rests on the lens front, 3.60 mm behind
the corneal apex [C]. Other models agree on what decides the look: Liou & Brennan
1997 has the cornea at R 7.77, Q −0.18 and the aqueous 3.16 mm deep (two independent
secondary sources agree; original not opened) [S]; Arizona has R 7.8, Q −0.25 [S].
A lecture slide reprints the lens conic as 3.316; the paper's value is −3.1316.

### Outer shape

| Quantity | Value | Source |
| --- | --- | --- |
| Globe transverse / vertical | 24.2 ± 1.9 / 23.8 ± 1.6 mm (CT, 500 eyes) | Bekerman et al. 2014 [V] |
| Sclera sphere radius | 12.5 mm, and a single sphere "fits poorly" | Bérard 2014 [V] |
| Visible iris diameter (white-to-white) | 11.71 ± 0.42 mm | Rüfer et al. 2005 [S]; tabulated in Consejo 2017 [V] |
| Topographic limbus | ellipse 12.73 × 11.73 mm; radius superior 5.60, inferior 6.36, nasal 6.25, temporal 6.07 mm | Consejo et al. 2017 [V] |
| Corneoscleral sag | 2.86 / 3.24 / 3.61 mm at 13 / 14 / 15 mm chords; temporal higher than nasal by 0.12–0.32 mm | Martínez-Plaza et al. 2025 [V] |
| Corneoscleral junction angle | 177.5 ± 1.1°: nearly tangential, not a crease | [S] |
| Iris thickness near the root | 0.48–0.52 mm | Ziaul et al. 2021 [V] |
| Pupil diameter | 4.1 ± 0.7 mm in light, 6.4 ± 0.9 mm in dim light; range 1.5–8 mm | Yang et al. 2002 [S]; Pamplona 2009 [V] |
| Pupil centre | about 0.3 mm off the corneal reflex; shifts about 0.16 mm on dilation | [S] |

The visible colour boundary (11.7 mm) and the curvature change (12.2 mm) are not the
same line (Consejo 2017) [V]. The measured sag at 13 mm (2.86 mm) is less than the
corneal conic extended that far (3.20 mm [C]): the sclera is flatter than the cornea.

### Tissue optics

| Tissue | Value | Source |
| --- | --- | --- |
| Sclera, reduced scattering μs′ | about 112 / 70 / 55 / 42 cm⁻¹ at 400 / 500 / 600 / 700 nm | Bashkatov et al. 2009 [V, read from figures] |
| Sclera, absorption μa | about 5 / 1.3 / 0.4 / 0.2 cm⁻¹ at 400 / 500 / 600 / 700 nm | same; ex vivo, g assumed 0.9 |
| Iris layers | anterior border layer 56.75 µm, stroma 285.5 µm | Lam & Baranoski 2006 [V] |
| Iris melanin (mg/ml), dark / medium / light | eumelanin 1.008 / 0.8138 / 0.1201; pheomelanin 0.2674 / 0.2054 / 0.0194 | same, Table 2 |
| Conjunctiva thickness | about 240 µm | [S] |
| Tear film | about 3 µm (one source) or 6.0 ± 2.4 µm (another), n 1.337; lipid layer 40–90 nm | [S]; the two thicknesses are unreconciled |
| Tear meniscus | height about 0.25 mm, radius about 0.29 mm | [S] |
| Reflectance at normal incidence | air–tear 2.1%; inner surfaces about 0.02% each | [C] |

### Detail scales

Conjunctival venules average 17–19 µm across (range 4–24 µm) [S]; the palisades at
the limbus are about 70–80 µm wide [S]. Resolving a venule at two texels needs about
8 µm per texel: roughly 4k texels across the visible sclera, 1.5k across the iris [C].

### No measured data found

- Roughness or BRDF of the cornea, tear film, sclera or conjunctiva (Bérard 2014
  states they did not capture reflectance).
- Depths of iris crypts and furrows, and the slope of the iris.
- Scattering of living sclera and iris (sclera data are ex vivo).
- The limbus's opacity profile from clear cornea to white sclera.
- Iris thickness at the collarette as a function of pupil size.

These are the parameters to fit by eye against the reference photographs.

## 4. Real data we can and cannot use

### Cannot ship

| Source | What it has | Why not |
| --- | --- | --- |
| Disney Research eye dataset (Bérard 2014) | Eyeball mesh, iris meshes at several dilations, textures, limbus map | "only for noncommercial use by a researcher"; "you may not place [it] on the internet" [V] |
| Digital Emily 2 | Polarised reference photographs of eyes; no eye meshes | Research and illustration only, no redistribution [V] |
| MetaHuman, Unity Digital Human | Production eye assets | No distribution in source form; Unity-only licence [S] |
| Texturing.xyz iris scans | 4K maps and geometry, $20–50 | Terms forbid open-source release [V] |
| UBIRIS, Warsaw-BioBase, ND-IRIS, CASIA, SBVPI | Iris and sclera image sets | Research-only agreements; mostly low resolution or near-infrared [V/S] |
| Reality Labs whole-eye OCT | OCT volumes with cornea and iris segmentation | CC BY-NC: internal reference at most |

### Can ship

| Use | Source | Licence |
| --- | --- | --- |
| Iris texture and look target (chosen) | Wikimedia Commons [`Iris_16032014.jpg`](https://commons.wikimedia.org/wiki/File:Iris_16032014.jpg), 3185×3359, Nikon D7000 macro, f/20 | CC BY-SA 3.0. The uploader is Mattis2412 while the EXIF names Mathias Appel: confirm the author before shipping |
| Second look target, brown | [`Iris_of_the_Human_Eye.jpg`](https://commons.wikimedia.org/wiki/File:Iris_of_the_Human_Eye.jpg), 2048×2048, macro flash | CC BY-SA 3.0 |
| Vessels | No ready-made map exists under an open licence. Derive from the chosen photo, or from [`Human_eye_iris_1.jpg`](https://commons.wikimedia.org/wiki/File:Human_eye_iris_1.jpg) (CC BY 4.0) | as listed |
| Pupil deformation ground truth | [`Pupillary_response.gif`](https://commons.wikimedia.org/wiki/File:Pupillary_response.gif), 1920×1080, 380 frames | CC BY-SA 4.0 |
| Geometry cross-check | NIH 3D [3DPX-020963](https://3d.nih.gov/entries/3DPX-020963), an eye mesh from Visible Human cryosections | CC BY 4.0; a cadaver eye, so anatomical, not optical, accuracy |

A CC BY-SA photograph is fine for an MIT project: only the derived texture file
carries the share-alike condition, with its own licence note (owner's ruling,
2026-11-28). The chosen photo has a mid-sized pupil and a window reflection on the
iris; both limit it as a texture source (section 2, pupil).

Tracing references for Blender need not be shippable (owner's ruling): only the
traced shape ends up in the model. The owner rejected a 1909 anatomical diagram and
asked for modern imaging, a vertical section, in more detail than the first finds
(7T MRI in Glarin et al. 2021; Visible Human 2.0 cryosections at 0.147 mm per pixel;
anterior OCT in Grulkowski et al. 2012). The search continues.

### Capturing our own

Bérard 2014's protocol [V]: macro lenses at f/11, flash as the main light in a dark
room, a mask shaping the flash's corneal reflection, and a lamp shone into the *other*
eye to set pupil size (the reflex is shared, so the captured eye gets no extra
highlight); ten dilation steps in about ten minutes.

With consumer equipment: a single flash frame at f/8–f/16 (living eyes defeat focus
stacking); crossed polarisers on flash and lens to remove the corneal reflection that
otherwise bakes into the texture, with a second polariser angle because the cornea is
birefringent; a colour chart in frame. This gets an iris texture, the vessels and a
pupil series under our own licence. It does not get the cornea's shape; that stays
with published measurements.

An iris photograph identifies a person. It needs written consent and an explicit
licence grant. Light exposure should stay within ISO 15004-2 / ICNIRP 2013 guidance;
we found no quantitative limit for photographic flash at close range.

## 5. Inside the eye

The camera will fly through the pupil to the retina (owner, 2026-11-28), so the
interior is real geometry and real imagery. A fourth survey covered it; [M] marks
values its author gave from memory, unverified.

### What it looks like, and why

- **Light enters through the pupil only**, plus a weak reddish glow through the eye
  wall: a light-blue iris passes about 1% of red and 0.2% of green light, a dark-brown
  one about a hundred times less (van den Berg 1991) [V]. The fundus reflects a few per
  cent: at 550 nm, cones 2.12%, pigment epithelium 0.56%, choroid 7.92% (van de Kraats
  & van Norren 2008) [V]. An honestly lit interior is very dark and red.
- **The familiar fundus image is a lighting choice**: a fundus camera shines light in
  along its own view. Surgeons see the interior under a light pipe: a spotlight with
  fall-off. Either is a real, documented way to see inside an eye.
- **Fundus colour** comes from melanin in the pigment epithelium and choroid plus
  choroidal blood; three variables reproduce it (Preece & Claridge 2002) [V]. Layered
  reflectance models: Delori & Pflibsen 1989 [V].
- **The lens is almost invisible from inside**: each surface reflects about
  0.03–0.07% against 2.5% at the cornea [C]. What shows is its edge, its scatter and
  its yellow tint, which grows with age (Pokorny 1987; templates in van de Kraats &
  van Norren 2007) [V].
- **Aqueous and vitreous share an index of about 1.336**, so only the cornea and the
  lens bend rays. Looking back out from inside, total internal reflection at the cornea
  starts at 46.6° [C]: the outside world shrinks to a round window.
- **From outside, the retina seen through the pupil is magnified about 15×** by the
  eye's own optics [M]. The flight goes from a narrow, magnified view to a plain one.

### Measured retina geometry

| Quantity | Value | Source |
| --- | --- | --- |
| Retina shape | oblate; vertex radii 12.91 mm horizontal, 12.72 mm vertical | Atchison 2005 [V], 2006 model [S] |
| Fovea | about 5° temporal of the optical axis | [M] |
| Optic disc relative to the fovea | 15.5 ± 1.1° nasal, 1.5 ± 0.9° above; about 4.5 mm [C] | Rohrschneider 2004 [V] |
| Optic disc size | 1.76 ± 0.31 mm wide, 1.92 ± 0.29 mm high; cup/disc about 0.34–0.39 | Jonas 1988 [S] |
| Foveal pit | 1.97 ± 0.18 mm wide, 122 ± 20 µm deep, slope about 12° | Dubis 2009, Wagner-Schuman 2011 [S] |
| Vessel-free zone at the fovea | 0.266 ± 0.097 mm² | Samara 2015 [V] |
| Retinal thickness | 227 ± 23 µm at the centre; thickest ring about 340 µm | Grover 2009 [V] |
| Vessels near the disc | arterioles about 150 µm, venules about 230 µm | [S] |
| Ora serrata (front edge of the retina) | 5.75 mm behind the limbus nasally, 6.5 mm temporally | textbooks [S] |
| Scale | about 0.29 mm of retina per degree of visual angle | Drasdo & Fowler 1974 [M] |

### Data we can ship

| Use | Source | Licence |
| --- | --- | --- |
| Wide retina coverage (200°) | Open ultra-widefield fundus dataset, figshare 26936446, 3900×3072, includes healthy volunteers | CC BY 4.0 [V] |
| True-colour centre with vessel masks | FIVES (figshare 19688169), 200 normal eyes at 2048×2048; HRF, 15 healthy eyes | CC BY 4.0 [V] |
| A single healthy fundus | Commons `Fundus_photograph_of_normal_right_eye.jpg`, 1411×1411 | CC0 [V] |
| Very high resolution | Commons `Fundus_photo_Retina_OD.jpg`, 15997×15989; health not stated | CC BY-SA 4.0 [V] |
| Cone mosaic for the last zoom | Roorda lab adaptive-optics images with cone coordinates, Zenodo 22862445 | CC BY 4.0 [V] |
| Interior reference views | Endoscope papers PMC13091845 and PMC11250702 | CC BY [V] |

Widefield (Optos) images are pseudocolour from two lasers, and their projection
stretches the centre by up to 79% in area against the periphery (Croft 2014) [V];
both need correcting before they wrap a sphere.

Not found under an open licence: a true-colour montage of one healthy eye out to
the ora; a photograph of the back of the iris and the lens edge in an eye with its
natural lens; healthy macular OCT volumes (the foveal pit is better built from the
published numbers above).

## 6. What we would build

This list predates the fly-through and the real-time ruling ("a lot of shortcuts…
but it should look photo realistic"). The renderer's foundation is an open design
question; the list stands as the effects to reproduce, not as the method.

In order of how much each decides the look at a few centimetres:

1. **Shape from measurement**: an aspheric cornea (R 7.72 mm, Q −0.26) joined
   tangentially to a flatter sclera, checked against the sag values and a real
   cross-section image. Frontal-projection UVs for the iris region.
2. **Cornea**: one refracting surface, index about 1.376, mirror-sharp reflection of
   the scene with Fresnel reflectance near 2%. Roughness only on the sclera.
3. **Iris as real relief**, not a disc: a height field in polar coordinates, with the
   view ray refracted and then marched against it, and the miss case handled.
4. **Iris lighting computed, not baked**: refract the light direction, add the
   caustic crescent from a table precomputed with our own geometry, keep the eye out
   of the shadow map.
5. **Pupil**: three or four authored iris states blended, with a nonlinear radial
   remap between them, driven by the Pamplona model.
6. **Limbus**: a sigmoid blend over a semi-transparent band, non-circular per the
   measured limbus.
7. **Sclera**: subsurface scattering fitted to the Bashkatov curves, vessels at
   depth, bluer and softer as they go deeper.
8. **Tear meniscus**: only once the eye sits in a face.

## Sources

Read in full [V]:

- Jimenez et al., "Next-Generation Character Rendering", GDC 2013 (Activision), slides and notes. <http://www.iryoku.com/downloads/Next-Generation-Character-Rendering-v6.pptx>
- Jimenez, "Separable Subsurface Scattering and Photorealistic Eyes Rendering", SIGGRAPH 2012 Advances in Real-Time Rendering. <https://advances.realtimerendering.com/s2012/>
- Bérard, Bradley, Nitti, Beeler, Gross, "High-Quality Capture of Eyes", ACM TOG 33(6), 2014. <https://studios.disneyresearch.com/2014/11/19/high-quality-capture-of-eyes/>
- Bérard, Bradley, Gross, Beeler, "Lightweight Eye Capture Using a Parametric Model", ACM TOG 35(4), 2016. <https://cgl.ethz.ch/Downloads/Publications/Papers/2016/Pas16a/Pas16a.pdf>
- Pamplona, Oliveira, Baranoski, "Photorealistic Models for Pupil Light Reflex and Iridal Pattern Deformation", ACM TOG 28(4), 2009. <https://www.inf.ufrgs.br/~oliveira/pubs_files/PLR/PLR_paper.pdf>
- Lam & Baranoski, "A Predictive Light Transport Model for the Human Iris", CGF 25(3), 2006. <http://www.npsg.uwaterloo.ca/resources/docs/eg06.pdf>
- Tomeo-Reyes, Ross, Clark, Chandran, "A Biomechanical Approach to Iris Normalization", ICB 2015. <https://www.cse.msu.edu/~rossarun/pubs/TomeoReyesIrisNormalization_ICB2015.pdf>
- Unity HDRP `Eye.hlsl` and `CirclePupilAnimation.cs`. <https://github.com/Unity-Technologies/Graphics>
- Epic, "Photorealistic Character" (UE 4.27). <https://dev.epicgames.com/documentation/en-us/unreal-engine/photorealistic-character?application_version=4.27>
- Escudero-Sanz & Navarro, "Off-axis aberrations of a wide-angle schematic eye model", JOSA A 16:1881, 1999. <https://opg.optica.org/josaa/abstract.cfm?uri=josaa-16-8-1881>
- Consejo, Llorens-Quintana, Radhakrishnan, Iskander, JCRS 43:667, 2017. <https://arxiv.org/pdf/1906.09149>
- Martínez-Plaza et al., Ophthalmic Physiol Opt 45:152, 2025. <https://pmc.ncbi.nlm.nih.gov/articles/PMC11629836/>
- Bekerman, Gottlieb, Vaiman, J Ophthalmol 2014. <https://pmc.ncbi.nlm.nih.gov/articles/PMC4238270/>
- Bashkatov et al., Proc SPIE 7163:71631R, 2009 (sclera optical properties).
- Ziaul et al., Cureus 13:e12521, 2021. <https://pmc.ncbi.nlm.nih.gov/articles/PMC7863027/>
- Li et al., "EyeNeRF", ACM TOG 41(4), 2022. <https://arxiv.org/abs/2206.08428>
- Khademi et al., "Reconstructing Realistic and Relightable Eyes", WACV 2026.

Not opened; cited through others [S]: François et al. 2009 (IEEE TVCG 15(5)), Lefohn
et al. 2003 (IEEE CG&A 23(6)), Wyatt 2000 (Vision Research 40(16)), Liou & Brennan
1997 (JOSA A 14:1684), Watson & Yellott 2012 (J Vision 12(10):12), Yang et al. 2002
(IOVS 43:2508), Rüfer et al. 2005 (Cornea 24:259).

## Open questions

- Unity's caustic lookup table (`EyeCausticLUT.hlsl`) and Unreal's eye material source
  were not read.
- François 2009 in full: it is the published route from one photograph to iris relief
  and to an "unrefracted" iris texture, which the chosen photo needs.
- Thin-film colour of the tear film at macro distance.
- Whether Mathias Appel is the author of the chosen iris photograph.
