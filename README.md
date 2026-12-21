# CosmoMap

> Fly from Earth's surface to the edge of the observable universe in one true-scale WebGPU scene, built from real survey data.

[![CI](https://github.com/rulkens/skymap/actions/workflows/ci.yml/badge.svg)](https://github.com/rulkens/skymap/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/rulkens/skymap)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D24-brightgreen)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.20037028-1f87b3?logo=zenodo&logoColor=white)](https://doi.org/10.5281/zenodo.20037028)

![cosmomap: the descent from the cosmic web to Earth](docs/screenshots/hero.gif)

**[Live demo →](https://cosmomap.org/app/)** &nbsp; · &nbsp; Chrome 113+ &nbsp; · &nbsp; Edge 113+ &nbsp; · &nbsp; Firefox 141+ (145+ on Apple Silicon macOS) &nbsp; · &nbsp; Safari 26+

## The zoom

CosmoMap covers nineteen orders of magnitude, from Earth's surface (about 10⁷ m) to the horizon of the observable universe (about 10²⁶ m), in a single scene with no scale breaks. Zoom out from Earth and you pass the planets, then the Gaia star field, then the galactic disk, and finally the cosmic web: about three million catalogued galaxies. Everything sits where its catalog says it should.

The guided tour, "The Long Way Out," plays the whole descent with captions and timed camera moves. You can also just explore: orbit freely, or jump anywhere by name with Cmd+K. CosmoMap is meant for teaching large-scale structure, for outreach, and for browsing the catalogs themselves.

The framing owes everything to [Powers of Ten](https://www.youtube.com/watch?v=0fKBhvDjuy0) (Charles and Ray Eames, 1977); CosmoMap tries the same journey with today's measured universe, and hands you the camera.

## Highlights

- **Galaxies**: about 3 million from SDSS, 2MRS, GLADE, and Milliquas. Each is a dot until you approach, then a procedural disk, then a real thumbnail ([how](docs/science.md#galaxy-level-of-detail)).
- **Cosmic web**: a DisPerSE filament skeleton and an MCPM slime-mould density volume trace the structure between the points.
- **Structures**: clusters, superclusters, voids, and groups from MCXC, MSCC, and other VizieR catalogs, plus the Milky Way's open clusters, globulars, and nebulae, with markers and labels.
- **Famous galaxies**: curated thumbnails and descriptions for the well-known Messier and NGC objects.
- **Stars**: 16.8 million from Gaia DR3, extended by the GCNS and Hipparcos-2 supplements. Stars close enough to resolve become true-scale spheres.
- **Galactic centre**: the S-stars orbit Sagittarius A\* on their measured Keplerian elements, with trails.
- **Solar system**: runs on a live clock. All the planets and their major moons, Pluto and Charon, Saturn's rings, the numbered asteroids, Earth's satellites, the Voyagers, Hubble and the Mars rovers, orbit trails, the Sun with bloom.
- **Earth**: PBR shading, night lights, relief, clouds, an atmosphere, and streamed surface tiles down to city scale.
- **Time**: jump the simulation to any date, change its rate, and share the moment with a `#t=` link.
- **Search**: Cmd+K reaches the famous atlas, 48,000 PGC name aliases, and named structures. `#focus=` links share camera targets; `#exhibit=`, `#tour=`, and `#clip=` links open a curated view or set it playing.
- **Opt-in**: DESI DR1 cones, the CF4++ flow field, constellations, and the CF-4 dark-matter volume are off by default in the Settings panel.
- **Debug**: press `d` for per-pass GPU timings and render-pass toggles.
- **Reproduce a view**: press `l` (the link prints to the console) or click `copy URL` in the debug panel's Camera section for a `#pose=` link that reopens the exact camera at the exact moment. Paste it into a bug report and the reader sees what you saw.

## Gallery

![Earth close-up with night lights and streamed surface tiles](docs/screenshots/earth-closeup.jpg)

_Earth from low orbit, with night lights and streamed surface tiles over the base map._

![Solar system with orbit trails](docs/screenshots/solar-system.jpg)

_The solar system at the current simulated time._

![Gaia star field and the procedural Milky Way](docs/screenshots/stars-milky-way.jpg)

_The Gaia star field giving way to the procedural Milky Way disk._

![Local volume with famous-galaxy thumbnails and labels](docs/screenshots/local-volume.jpg)

_The local volume: famous galaxies with curated thumbnails, structure labels, and filaments._

![Cosmic web at supercluster scale](docs/screenshots/cosmic-web.jpg)

_The point cloud, filament skeleton, and MCPM volume at supercluster scale._

## The data

The main datasets CosmoMap renders are listed below. [docs/science.md](docs/science.md) explains how catalogue brightness, colour, and selection effects turn into pixels. Every source, with full citations and license terms, is in [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

**Sky**

| Source                                                                                                                                                                            | Contributes                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [SDSS DR17](https://www.sdss4.org/dr17/) (spectroscopic)                                                                                                                          | Deep northern spectroscopic slice, ~500k galaxies                               |
| [2MRS](https://lweb.cfa.harvard.edu/~dfabricant/huchra/2mass/)                                                                                                                    | All-sky near-IR redshift survey, local volume in every direction                |
| [GLADE v2.3](http://glade.elte.hu/)                                                                                                                                               | All-sky million-galaxy compilation, fills SDSS's footprint gaps                 |
| [Milliquas v8](https://quasars.org/milliquas.htm)                                                                                                                                 | ~940k spectroscopic quasars and AGN                                             |
| [DESI DR1 LSS](https://data.desi.lbl.gov/doc/releases/dr1/)                                                                                                                       | Deep cone (Corona Borealis), wedge, and Sloan Great Wall slices; off by default |
| [Gaia DR3](https://www.cosmos.esa.int/web/gaia/dr3) + [GCNS](https://www.cosmos.esa.int/web/gaia/edr3-gcns) + [Hipparcos-2](https://www.cosmos.esa.int/web/hipparcos/hipparcos-2) | ~16.8M Milky Way stars, local 100 pc supplement, naked-eye bright stars         |
| Famous atlas                                                                                                                                                                      | Curated Messier/NGC thumbnails and editorial descriptions                       |
| [MCXC](https://heasarc.gsfc.nasa.gov/W3Browse/rosat/mcxc.html) + [MSCC](https://cdsarc.cds.unistra.fr/viz-bin/ReadMe/J/MNRAS/445/4073?format=html) + VizieR structures            | Cluster, supercluster, void, and group markers                                  |
| [DisPerSE](https://www2.iap.fr/users/sousbie/web/html/indexd41d.html) filaments                                                                                                   | Derived cosmic-web skeleton, computed offline from the point cloud              |
| [CF-4 density](https://projets.ip2i.in2p3.fr/cosmicflows/) (Courtois 2025)                                                                                                        | Dark-matter density volume; off by default                                      |
| [MCPM cosmic web VAC](https://www.sdss4.org/dr17/data_access/value-added-catalogs/?vac_id=cosmic-web-environmental-densities-from-mcpm-slimemold) (Wilde 2023)                    | Slime-mould cosmic-web density volume                                           |
| [CF4++ flow field](https://projets.ip2i.in2p3.fr/cosmicflows/)                                                                                                                    | Peculiar-velocity streamline field; off by default                              |

**Solar system**

| Source                                                                                                                                             | Contributes                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation) + [EOX s2cloudless](https://s2maps.eu) | Earth whole-globe imagery and a deeper Sentinel-2 tile band                                                                                                                                                                                                                                                                          |
| Planet, moon, and ring textures                                                                                                                    | [Solar System Scope](https://www.solarsystemscope.com/textures/), [USGS Astrogeology](https://astrogeology.usgs.gov/), and NASA mission mosaics                                                                                                                                                                                      |
| Spacecraft and small-body models                                                                                                                   | NASA 3D models of the Voyagers, Hubble, and the Mars rovers; mission shape models of Phobos, Deimos, Vesta, Ceres, and Bennu from NASA's Planetary Data System                                                                                                                                                                       |
| Whale and bowl of petunias                                                                                                                         | ["Livyatan melvillei"](https://sketchfab.com/3d-models/livyatan-melvillei-8313bd7fde514b108c9ef469817b62ba) by [Major](https://sketchfab.com/majorgalah) and ["Flowers Petunia White"](https://sketchfab.com/3d-models/74c653b4413f40ba8ec753004b2deea0) by [Marianne Goudriaan](https://sketchfab.com/mariannegoudriaan), CC BY 4.0 |

## Quickstart

Requires Node 24+ (`nvm use` picks it up from `.nvmrc`).

```bash
npm install
npm run dev
```

Open http://localhost:5173. Drag to orbit, scroll to zoom (on touch: drag and pinch).

For real data, pull the prebuilt catalogs:

```bash
npm run fetch-data
```

This downloads the catalog, star, structure, and filament binaries from R2 into `public/data/`. They are the same files the live site serves. If you want to build them from the raw catalogs instead, see [docs/DATA.md](docs/DATA.md).

## How it works

The render loop lives in a long-running imperative engine. React subscribes to it for the handful of state slices the UI needs and owns nothing that updates per frame. The engine renders on demand: input and loading events request a frame, and the loop goes idle when nothing is moving. Every visible pass draws into one `rgba16float` HDR target, tone-mapped to the display at the end of the frame. Reversed-Z depth and a floating-origin camera hold precision across the full 10⁷–10²⁶ m range.

Catalog data ships in binary formats, tiered, content-hashed, and streamed from R2 through a manifest fetched at boot:

- **SKMP v9**: galaxies, 64 bytes per row
- **SKOI / SKOC v1**: stars as an octree index plus chunk objects (SKST v1 tier bins remain as the alternative `format: 'skst'`)
- **CCAT v1**: structures (clusters, superclusters, voids, groups)
- **SCFD v4**: scalar fields (density and flow volumes)
- **FILA v1**: filaments

For more depth: [docs/RENDERER.md](docs/RENDERER.md) (renderer map, WebGPU landmines), [docs/DATA.md](docs/DATA.md) (pipeline, binary formats), [docs/science.md](docs/science.md) (rendering conventions), [docs/adrs/](docs/adrs/) (decision records).

## Finding your way around

The code is documented didactically throughout. If you're also looking to learn WebGPU, GPU picking, or the basics of cosmological coordinate math, the source is meant to be read.

```
src/
  components/   React UI shell (settings, info cards, tour, time bar)
  services/
    engine/     frame program, render scheduling, catalog loading
    gpu/        renderers and the WGSL/WESL shaders
    camera/     orbit camera, tweens, animation clips
  state/        Redux Toolkit slices, selectors, sagas
  data/         source registry and binary format specs
  utils/        pure helpers, heavily tested
tools/          data pipeline: fetchers, builders, workbenches, recorder
data/raw/       raw catalog downloads (payloads gitignored)
public/data/    built binaries the renderer loads (gitignored)
docs/           DATA.md, RENDERER.md, science.md, adrs/, BACKLOG.md
tests/          Vitest suite, mirrors src/
```

## Dev tools

- Three renderer workbenches deploy next to the main app: [/galaxy/](https://cosmomap.org/galaxy/) (procedural Hubble-sequence galaxy), [/mcpm/](https://cosmomap.org/mcpm/) (MCPM cosmic-web workbench), [/flow/](https://cosmomap.org/flow/) (CF4++ flow-field visualizer)
- `npm run perf` measures per-pass GPU timings headlessly
- `npm run record-tour` renders the guided tour to 4K video offline
- The Vitest suite runs 7,500+ tests across 1,100+ files, mirroring the `src/` tree

## Direction

- More measured data where procedural stand-ins currently fill in
- Work further down the powers-of-ten scale, from Earth's surface toward human scale
- Spatial chunking to get past the few-million-point ceiling; SDSS's full photometric catalog holds around a billion objects
- Wider platform support as WebGPU lands in more browsers

The live queue is [docs/BACKLOG.md](docs/BACKLOG.md).

## Cite, credit, and license

If you use CosmoMap in a publication, talk, or derived work, please cite it via [CITATION.cff](CITATION.cff). GitHub's "Cite this repository" sidebar button exposes BibTeX and APA forms.

CosmoMap's source code is MIT-licensed; see [LICENSE](LICENSE). The catalog data, imagery, and external services it uses carry their own citation requirements and license terms: some are public domain or CC BY, some are non-commercial (Gaia's stars are CC BY-NC, the close-up Earth imagery CC BY-NC-SA), and several state no licence at all. So the MIT licence does not cover what CosmoMap shows, or pictures taken of it. Each source is listed with its terms in [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

To work on CosmoMap, start with [CONTRIBUTING.md](CONTRIBUTING.md).

[CLAUDE.md](CLAUDE.md) at the repo root is onboarding guidance for AI coding assistants. It isn't load-bearing for the build or runtime. It exists because parts of this project were developed with AI assistance, and that context helps future AI-assisted edits.
