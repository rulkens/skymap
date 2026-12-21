# `shared/` — the generation front-end both tiers read

Turns one `GalaxyParams` preset into one `GalaxyDescription`, then hands that to
each tier: `v1/` packs it into `GENERATION_UNIFORMS` bytes and binds them to its
compute shaders; the milkyWay Layer's `field/` builds its Gaussian mixtures from it. That is the whole
reason this folder exists: **one galaxy, one description, two renderings.**

## Flow

```
GalaxyParams
  │  classifyHubbleType          params.type ("SBb") → GalaxyCategory ("barred")
  │  hubbleStageOf               params.type ("SBb") → RC3 stage T (3)
  │  galaxyLightDecomposition    stage+category → bulge/bar/disc/halo shares of LIGHT
  ▼
describeGalaxy(params) → GalaxyDescription   ← every construction-time RNG draw
  ├──► v1: galaxyPopulationCountShares (light ÷ SPRITE_POPULATION_BRIGHTNESS) →
  │        splitStarBudget → carveStarLayout/carveDustLayout →
  │        generationUniformValues → writeUniformBuffer → generate.wesl
  └──► field/: buildGalaxyFieldMixture(description, …)
```

The whole right-hand branch — how many sprites, carved into which slots, packed
at which offset — lives under `v1/`. This folder stops at the light.

`generationUniformsLayout.ts` (`GENERATION_UNIFORMS`) is the `GenUniforms` struct's layout,
computed from `generate.wesl`; `describeGalaxy` sizes its arm/clump/cloud loops off its array
counts. `populationIds.ts` names the population codes the shader switches on, hand-mirrored into
the shader and guarded by `tests/…/shared/generationShaderParity.test.ts`.

## Landmines

**`describeGalaxy` owns every shared RNG draw; nothing else may draw.** The four
streams are consumed in one fixed order, and `randomGalaxyParams` plus every
seeded preset are pinned to it — reorder a draw, add one, or skip one and every
galaxy in the gallery rerolls. A pinned value (`barAngleDeg`, `armAges[a]`)
still consumes its draw for exactly that reason.

**The milkyWay Layer's `field/` depends on this folder through DATA, not imports.** Nothing under `src/layers/milkyWay/field/`
imports anything here; the wiring happens in the caller
(`tools/galaxy-renderer/src/engine/sprites/generateGalaxy.ts`).
Grepping the import graph alone will tell you this folder is v1-only. It is not.

**`shared/` must never import `v1/`.** v1 is scheduled for deletion (see
`v1/README.md`); an edge in that direction takes the field down with it. The dependency
runs `v1 → shared` and `field/ ← shared` (by data), never back.

**Light is the source, star counts are derived — never the reverse.**
`galaxyLightDecomposition` is a Hubble-stage table from the literature (sources
on `GalaxyLightDecomposition`), and its lanes sum to 1, so `luminosity` times a
lane IS what that population emits and the analytic field applies no
per-population multiplier at all. The backwards reading — light divided by what
one of its stars emits — is `v1/galaxyPopulationCountShares` over
`v1/SPRITE_POPULATION_BRIGHTNESS`, and it is v1's alone; the inversion is closed
by `tests/…/v1/galaxyPopulationCountShares.test.ts`. Globular-cluster stars are
outside the table entirely: 90-star knots at random radii are not a smooth field.

**A category may only be lit for geometry it actually builds.** Only `barred`
gets a bar out of `barLengthOf`, and only a non-elliptical gets a disc, so
`galaxyLightDecomposition` zeroes those lanes and hands the light to the
population that does exist. A lane whose builder never runs is light nothing
emits — invisible in the mixture's own flux ledger, which measures what was
pushed.

**Nothing here may read a star budget, or a star.** Neither is reachable from
this folder by design: `StarBudget`, the count shares it quantises and the
per-sprite brightness those divide by all live under `v1/`, and
`GalaxyDescription` carries no sprite quantity — so a re-introduction has to add
the import edge the landmine above forbids. It is worth the guard: sprite count
goes as N^(1/3), so the mixture's emission or the HII `tierFlux`
(`src/layers/milkyWay/field/starFormation/utils/buildHiiShellsAndYoungWithSegments.ts`)
anchored on it would change brightness by 26% per tier step with the structure untouched —
invisible on screen, since the sprite bag itself drifts by the same factor.
Both scale off `GalaxyDescription.luminosity`, a function of size alone.

**Arm-table lane 7 (`age`) is analytic-field-only.** The sprite shader never
reads it. Lanes 0-6 are what `armStarSample` consumes.

**Uniform edits are shader edits.** The layout comes from `GenUniforms`, so adding a field is
a WGSL change plus a name in `generationUniformValues`; a missing or renamed one is a type error.
