import type { DocsCommandGroup } from '../@types/DocsCommandGroup';

const DATA = 'docs/DATA.md';
const DEPLOY = 'docs/DEPLOY.md';
const SITE_TOOLS = 'tools/site/README.md';
const SCENE = 'tools/scene-workbench/README.md';
const RECORD = 'tools/record/README.md';
const CONTRIBUTING = 'CONTRIBUTING.md';

/**
 * The tables of the Command-line tools page (content/docs/developers/cli.mdx):
 * every `npm run` script a developer types, by task. A row with several
 * scripts is a family that does one thing to different inputs.
 * tests/packages/website/docsProject.test.ts holds this list and
 * DOCS_COMMANDS_UNLISTED to the scripts of the root package.json: a script
 * added there fails the test until it has a row or a reason to have none.
 */
export const DOCS_COMMANDS: readonly DocsCommandGroup[] = [
  {
    id: 'run-and-build',
    title: 'Run and build',
    rows: [
      {
        scripts: ['fetch-data'],
        does: 'Downloads the published app’s built data files into public/data/, so that a fresh copy of the repository has something to draw.',
        manual: DATA,
      },
      {
        scripts: ['dev'],
        does: 'Serves the app from the source, on port 5173, and reloads it as files change.',
        manual: 'README.md',
      },
      {
        scripts: ['build'],
        does: 'Checks the types, then builds the app, the three public workbenches and this site into dist/.',
        manual: DEPLOY,
      },
      {
        scripts: ['preview'],
        does: 'Serves what the build wrote.',
        manual: DEPLOY,
      },
      {
        scripts: ['desktop'],
        does: 'Builds the desktop app for kiosks and planetarium domes and opens it in a window, drawing the data in public/data/.',
        manual: 'docs/DESKTOP.md',
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    rows: [
      {
        scripts: [
          'fetch-2mass-xsc',
          'fetch-celestrak',
          'fetch-cf4',
          'fetch-desi',
          'fetch-dhm',
          'fetch-eox',
          'fetch-gaia',
          'fetch-galstreams',
          'fetch-height',
          'fetch-horizons',
          'fetch-hyperleda',
          'fetch-local-bubble',
          'fetch-milliquas',
          'fetch-mpcorb',
          'fetch-sbdb-diameters',
          'fetch-skraafoto',
          'fetch-structures',
          'fetch-textures',
          'fetch-vasiliev2021',
          'fetch-voyager-windows',
        ],
        family: 'fetch-<source>',
        does: 'One for each source, downloading its raw files into data/raw/: <sources>. The one for structures fetches both cluster catalogues; those for dhm and skraafoto need an API key.',
        manual: DATA,
      },
      {
        scripts: ['build-all', 'build-tiers'],
        does: 'Cross-matches the galaxy catalogues and writes one file for each catalogue at each data size. The two names run the same tool.',
        manual: DATA,
      },
      {
        scripts: ['build-stars-rs', 'build-stars'],
        does: 'Write the star files at each data size: the first in Rust, which the published files come from, the second the reference build in TypeScript.',
        manual: 'tools/stars-rs/README.md',
      },
      {
        scripts: ['build-famous', 'build-famous-stars', 'build-structures'],
        does: 'Write the named galaxies, the named stars and the markers of clusters, superclusters and the other structures, from two cluster catalogues and the lists kept in data/seeds/.',
        manual: DATA,
      },
      {
        scripts: ['build-filaments', 'build-filaments-sdss', 'build-filaments-small'],
        does: 'Trace the filament skeleton of the cosmic web with DisPerSE from the built galaxy files: 2MRS and GLADE together, SDSS alone as a test, or a sparser skeleton at a higher threshold.',
        manual: DATA,
      },
      {
        scripts: [
          'build-mcpm',
          'build-2mrs',
          'build-dust',
          'build-flow-field',
          'build-local-bubble',
        ],
        does: 'Write the two density fields of the cosmic web (SDSS and 2MRS), the dust around the Sun, the CF4++ velocity field and the shell of the Local Bubble.',
        manual: DATA,
      },
      {
        scripts: ['build-mcpm-bricks', 'build-2mrs-bricks', 'build-dust-bricks'],
        does: 'Cut the two density fields and the dust at full resolution into the bricks the app streams in close up, from native grids that only the maintainer’s machine holds.',
        manual: DATA,
      },
      {
        scripts: ['build-stellar-streams'],
        does: 'Write the particles of the stellar streams around the Milky Way: Sagittarius from an N-body model, the others from the galstreams tracks that fetch-vasiliev2021 and fetch-galstreams downloaded.',
        manual: 'tools/streams/README.md',
      },
      {
        scripts: ['build-ephemeris-corrections', 'build-planet-facts'],
        does: 'Fit the corrections to the planets’ and moons’ orbits against JPL Horizons, and compile the facts an info card shows. Both write source files that are committed.',
        manual: 'data/raw/horizons/README.md',
      },
      {
        scripts: ['build-sampled-tracks', 'build-mission-events'],
        does: 'Write one track file per Voyager and one for 2026 QQ8 from the state vectors and the encounter windows that fetch-horizons and fetch-voyager-windows downloaded, and compile the Voyagers’ launch, flyby and milestone events. Body ids after -- write only those tracks.',
        manual: DATA,
      },
      {
        scripts: ['build-satellites', 'live-satellites'],
        does: 'Write the file of satellite orbits from the CelesTrak groups that fetch-celestrak downloaded. live-satellites runs both; the Live datasets workflow runs it every day and uploads the file.',
        manual: DATA,
      },
      {
        scripts: ['build-asteroids'],
        does: 'Write the file of asteroid orbits, every numbered minor planet the Minor Planet Center lists, from the file fetch-mpcorb downloaded, with the names, the Center’s terms and the diameters fetch-sbdb-diameters downloaded beside it.',
        manual: 'data/raw/mpcorb/README.md',
      },
      {
        scripts: ['build-textures', 'build-surface-tiles', 'build-site-ground-heights'],
        does: 'Resize the maps of planets and moons to the three data sizes, cut Earth and Mars into tiles, and read the height of the ground under each rover and under Søndermarken.',
        manual: DATA,
      },
      {
        scripts: ['bake-horizon'],
        does: 'Bakes the terrain shadow tiles of Earth, the Moon or Mars from their height tiles, and the whole-globe shadow maps. Options: --body, --band and --workers.',
        manual: 'tools/textures/surfaceHorizon/README.md',
      },
      {
        scripts: ['fetch-cloud-inputs'],
        does: 'Downloads the cloud bake’s fixed inputs, about 400 MB: the static cloud map it matches its map to and the twelve Blue Marble months of 2004 it cuts the ice mask from. It runs fetch-textures with --cloud-inputs and needs -- --confirm.',
        manual: 'data/raw/clouds/README.md',
      },
      {
        scripts: ['bake-clouds'],
        does: 'Bakes one day’s global cloud map from weather-satellite imagery with tools/cloud-bake-rs. Options: --date, --out and --offline.',
        manual: 'tools/cloud-bake-rs/README.md',
      },
      {
        scripts: ['build-live-clouds'],
        does: 'Bakes yesterday’s cloud map, writes it at the three data sizes under a dated folder and points the clouds pointer at it. The Live datasets workflow runs it every day and uploads the files.',
        manual: DATA,
      },
      {
        scripts: ['import-mesh', 'prebake-mesh', 'build-meshes'],
        does: 'Take a 3D model from its download to the mesh and textures the app loads. The first two run Blender.',
        manual: DATA,
      },
      {
        scripts: ['bake-lidar', 'bake-splats', 'bake-mesh', 'crop-mesh', 'repack-atlas'],
        does: 'Reconstruct a place from a laser scan and aerial photographs: a point cloud, Gaussian splats, a textured mesh, the mesh cut to an outline, and its texture packed again at a set size.',
        manual: SCENE,
      },
      {
        scripts: [
          'build-fonts',
          'build-env-brdf-lut',
          'build-blue-noise-mask',
          'build-pgc-aliases',
        ],
        does: 'Write four small files that are committed: the label font as a distance-field atlas, a lookup table for lighting the 3D models, a noise pattern that hides the step grid in the cosmic-web volume, and the catalogue names the search knows a galaxy by.',
        manual: DATA,
      },
      {
        scripts: ['build-aurora-luts'],
        does: 'Writes the two committed tables the aurora is drawn from: how much light the incoming electrons leave at each height, from a standard model of the upper atmosphere, with the red layer above it, and a short looping fluid simulation that gives the curtains their fine pleats.',
        manual: DATA,
      },
      {
        scripts: [
          'expand-famous',
          'famous-seed-from-leda',
          'fetch-famous-images',
          'build-famous-thumbs',
          'build-famous-hires',
        ],
        does: 'Maintain the list of named galaxies and their pictures: add entries from the Messier and Caldwell lists or from HyperLEDA, fetch a picture of each into public/images/famous/, and prepare the pictures for the cards and for upload.',
        manual: 'tools/famous-curator/README.md',
      },
      {
        scripts: ['promote-mcpm-workbench'],
        does: 'Turns a density cube exported from the MCPM workbench into a field the app can show.',
        manual: 'packages/mcpm-workbench/README.md',
      },
      {
        scripts: ['convert-workbench-export'],
        does: 'Pads a density cube exported from the MCPM workbench to the volume pyramid grid and writes its four downsampled tiers.',
        manual: 'docs/DATA.md',
      },
      {
        scripts: ['build-data-manifest'],
        does: 'Puts a hash of each built file’s contents into its name and writes the list the app finds the files by. The commands that write catalogue, star, named-object, structure, filament, field and mesh files run it themselves.',
        manual: DATA,
      },
    ],
  },
  {
    id: 'pictures-and-films',
    title: 'Pictures and films',
    rows: [
      {
        scripts: ['shot'],
        does: 'Takes a picture of any link into the app, in a headless browser, and prints the file’s path.',
        manual: 'tools/shot/README.md',
      },
      {
        scripts: ['mock'],
        does: 'Shows a design mockup on top of the running app and takes a new picture of it each time you save it, in about a third of a second.',
        manual: 'tools/mock/README.md',
      },
      {
        scripts: ['capture-featured'],
        does: 'Takes the small pictures on the cards of the search, one for each card that has none.',
        manual: 'tools/capture/README.md',
      },
      {
        scripts: ['capture-structures'],
        does: 'Cuts the small pictures of star clusters, nebulae and the Galactic Centre out of a sky survey, one for each that has none.',
        manual: 'tools/capture/README.md',
      },
      {
        scripts: ['record-tour', 'record-clip'],
        does: 'Record a tour, or one clip, frame by frame into an MP4 film. A slow frame costs time, and the film stays smooth.',
        manual: RECORD,
      },
      {
        scripts: ['tour-length'],
        does: 'Prints the steps of a tour with the time each takes, and the total.',
        manual: 'tools/animation/tourLength.ts',
      },
      {
        scripts: ['site:shots', 'site:loops', 'site:media'],
        does: 'Take this site’s pictures and its short films from a running app, and cut the flight on the home page from a recording.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:press-kit'],
        does: 'Builds the press kit the About page offers: the logo, the app icon, pictures, a portrait, a film and a fact sheet, in one zip.',
        manual: SITE_TOOLS,
      },
    ],
  },
  {
    id: 'measuring',
    title: 'Measuring',
    rows: [
      {
        scripts: ['perf'],
        does: 'Flies the camera to fixed views in a headless browser and reports how long the graphics processor takes over each part of a frame.',
        manual: 'tools/perf/README.md',
      },
      {
        scripts: ['perf:cpu'],
        does: 'Flies the camera to the same views and reports how long the main thread takes over each part of a frame.',
        manual: 'tools/perf/cpuPerf.ts',
      },
      {
        scripts: ['galaxy-renderer:perf'],
        does: 'Opens the running galaxy renderer at fixed views in a headless browser and reports the milliseconds its Milky Way model takes over a frame, and how much of that each part of the model costs.',
        manual: 'tools/galaxy-renderer/README.md',
      },
      {
        scripts: ['loadtime'],
        does: 'Builds the app and loads it in a headless browser at phone size on a slow connection, and reports the seconds until each step of the loading is done.',
        manual: 'tools/loadtime/README.md',
      },
      {
        scripts: ['phone'],
        does: 'Serves the app to an Android phone on the same WiFi and, over USB, opens links there, takes pictures, lists what it downloads and times its frames.',
        manual: 'tools/phone/README.md',
      },
      {
        scripts: ['structure-audit'],
        does: 'Writes one page of tables on the app’s source: which folder imports which, import cycles, unused exports and repeated code.',
        manual: 'tools/structure-audit/README.md',
      },
      {
        scripts: ['mcpm-workbench:compare'],
        does: 'Compares two density cubes, one from the MCPM workbench and one from the program it was ported from, and prints how far apart they are.',
        manual: 'packages/mcpm-workbench/README.md',
      },
    ],
  },
  {
    id: 'code',
    title: 'Code',
    rows: [
      {
        scripts: ['typecheck', 'typecheck:fast', 'typecheck:dts'],
        does: 'Check the types of the app, the tools and this site. The second uses the preview of the TypeScript 7 compiler and is faster; a pull request has to pass the first. The third, which both run first, checks the type declaration files of the project itself, which the others skip.',
        manual: CONTRIBUTING,
      },
      {
        scripts: ['test', 'test:watch'],
        does: 'Run the tests once, or again each time a file changes.',
        manual: CONTRIBUTING,
      },
      {
        scripts: ['lint', 'lint:fix'],
        does: 'Run ESLint over the repository; the second also applies the fixes it can make.',
        manual: 'eslint.config.js',
      },
      {
        scripts: ['format', 'format:all', 'format:check'],
        does: 'Run Prettier: over the files the current branch has touched, over every file, or without writing anything.',
        manual: 'tools/dev/format-changed.sh',
      },
      {
        scripts: ['move-files', 'refactor'],
        does: 'Move or rename files and rewrite every import that names them; the second also renames, extracts, inlines and deletes a symbol across the repository.',
        manual: '.claude/skills/refactor/SKILL.md',
      },
      {
        scripts: ['wesl-types'],
        does: 'Regenerate the TypeScript types of every shader’s bound struct layouts after a uniform or storage struct changes.',
        manual: '.claude/skills/wesl-shaders/SKILL.md',
      },
    ],
  },
  {
    id: 'workbenches',
    title: 'Workbenches',
    rows: [
      {
        scripts: [
          'galaxy-renderer',
          'mcpm-workbench',
          'flow-workbench',
          'scene-workbench',
          'curate-famous',
          'albedo-bench',
        ],
        does: 'Each serves one workbench from the source, on a port of its own.',
        manual: 'tools/utils/io/devPorts.ts',
      },
    ],
  },
  {
    id: 'this-site',
    title: 'This site',
    rows: [
      {
        scripts: ['site'],
        does: 'Serves this site from the source, on port 5800.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:build', 'site:check'],
        does: 'Build the site into dist/home/, and check its types.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:links'],
        does: 'Follows every link, picture and anchor of the built site and fails on one that leads nowhere.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:structure'],
        does: 'Compares the headings of each landing page in the built site with its structure file and fails on one that only one of the two has.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:sections'],
        does: 'Shoots one page of the running site at each width, as the full page and one picture per section, for a design review.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:judge', 'site:requests'],
        does: 'Report on every picture of one page of the running site: the file chosen against the width it is drawn at, how much its frame cuts away, how bright it is, beside a sheet of all of them. The second files a request for a new picture and answers it.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:external'],
        does: 'Asks for every address outside the site that a built page links to, and lists each one that is gone with its pages and its data row.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:repeats'],
        does: 'Reads every page of the built site and fails when one sourced sentence is printed in full on more pages than the set limit.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:modes'],
        does: 'Builds the home page as a preview and as the live site, and fails when the robots tag, canonical address, sitemap or asset folder does not match the mode.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:compare'],
        does: 'Shoots every page of two built copies of the site at a desktop and a phone width, and fails on a page that differs in more than a thousandth of its pixels or is in one copy only.',
        manual: SITE_TOOLS,
      },
      {
        scripts: ['site:fold'],
        does: 'Opens every page of a running site in several window sizes and fails where a page’s title and lead do not fit the first screen.',
        manual: SITE_TOOLS,
      },
    ],
  },
];

/**
 * Scripts of the root package.json that the page leaves out, by the reason:
 * the page says the kinds in one sentence and names none of them.
 */
export const DOCS_COMMANDS_UNLISTED: readonly { why: string; scripts: readonly string[] }[] = [
  {
    why: 'npm runs it by itself, before dev',
    scripts: ['predev'],
  },
  {
    why: 'build runs them',
    scripts: ['galaxy-renderer:build', 'mcpm-workbench:build', 'flow-workbench:build'],
  },
  {
    why: 'the Live datasets workflow runs them',
    scripts: ['live-matrix', 'live-publish-list'],
  },
  {
    why: 'they publish, and need the owner’s keys',
    scripts: ['deploy', 'sync-r2', 'sync-r2-secure', 'r2-cors'],
  },
  {
    why: 'they are probes and surveys written for one question',
    scripts: [
      'galaxy-renderer:probe',
      'mcpm-workbench:probe',
      'scene-workbench:probe',
      'spike-virtual-time',
      'desi-cone-census',
      'report-site-terrain',
      'verify-flow-field',
      'fit-pluto-chroma',
    ],
  },
];
