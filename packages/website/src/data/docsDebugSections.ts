import type { DocsDebugSection } from '../@types/DocsDebugSection';

const PANEL = 'src/components/DebugPanel';

/**
 * The parts of the debug panel, top to bottom, for the table on the Debug page
 * (content/docs/developers/debug.mdx). Each was opened in the running app on
 * 7 October 2026. tests/packages/website/docsProject.test.ts counts the parts
 * the panel's own file mounts and finds each heading in the file named here,
 * so a part added to the panel fails the test until it has a row.
 */
export const DOCS_DEBUG_SECTIONS: readonly DocsDebugSection[] = [
  {
    heading: 'Asset Loading',
    shows:
      'Every file the app can fetch, with its place in the queue, whether it is waiting, on its way, loaded or failed, the seconds it took, and a Reload button. The three numbers in the heading count the files not yet asked for, the loaded and the failed.',
    file: `${PANEL}/AssetLoadingTitle.tsx`,
  },
  {
    heading: 'FPS',
    shows:
      'One line, always on: frames a second, and the milliseconds of script the app runs for each frame. It reads “idle” while nothing moves, because the app then draws no frames.',
    file: `${PANEL}/FrameStatsRow.tsx`,
  },
  {
    heading: 'GPU Timings',
    shows:
      'With the gpuTimings flag: the time the graphics processor takes over each drawing step, averaged over 60 frames, with a small chart of the last frames. Without the flag, one line that says how to turn it on.',
    file: `${PANEL}/GpuTimingsSection.tsx`,
  },
  {
    heading: 'Memory',
    shows:
      'The graphics memory the app has allocated, in megabytes for each owner (a planet’s map, a catalogue’s points, a render target), and the size of the script heap.',
    file: `${PANEL}/MemorySection.tsx`,
  },
  {
    heading: 'Camera',
    shows:
      'Which frame the camera is steered in, its heading, tilt and roll against their targets, and its height over the focus in radii. Sliders set the heights at which it changes frame. Three buttons copy the view: as a link, as JSON, and as a pose for an exhibit.',
    file: `${PANEL}/CameraStateSection.tsx`,
  },
  {
    heading: 'Renderer Toggles',
    shows:
      'A switch for every drawing step of the frame, in drawing order, to take one out of the picture.',
    file: `${PANEL}/RenderTogglesSection.tsx`,
  },
  {
    heading: 'Cosmic web density (tuning)',
    shows:
      'For each density field: intensity, contrast, trim, density, exposure and one of 21 colour palettes.',
    file: 'src/layers/cosmicWebDensity/densityCubes/ui/CosmicWebDensityTuningSection.tsx',
  },
  {
    heading: 'Flow tuning',
    shows:
      'The flow ribbons: how many, the length of their trails, speed, and how they are spread.',
    file: 'src/layers/flow/streamlines/ui/FlowTuningSection.tsx',
  },
  {
    heading: 'Zone of Avoidance tuning',
    shows: 'The strength, falloff, edge and two colours of the band.',
    file: 'src/layers/zoneOfAvoidance/shell/ui/ZoneOfAvoidanceTuningSection.tsx',
  },
  {
    heading: 'Local Bubble tuning',
    shows: 'The intensity of the shell.',
    file: 'src/layers/localBubble/shell/ui/LocalBubbleTuningSectionContainer.tsx',
  },
  {
    heading: 'Aurora',
    shows:
      'What the aurora pass draws: the finished curtains, or one step of how they are made (the forecast outline, the curtain lines before and after the flow shapes them, one stage of the flow that folds them laid flat along the bottom of the view, the curtains from above, how far the nearest curtain light is, light against height, march steps per pixel). Sliders for that flow, for the fine fluid that rolls every curtain up and stirs its light and for how wide a curtain starts out, all simulated again as they move; for the stage shown and how far the strip is zoomed in; and for how bright the curtains and the strands inside them are. A button puts them back to their defaults.',
    file: 'src/layers/aurora/curtains/ui/AuroraDebugSectionContainer.tsx',
  },
  {
    heading: 'Interstellar dust (tuning)',
    shows:
      'What the dust shows: the stars it dims and reddens, or the dust itself as a warm glow or in the cosmic web’s density colours. Each view has its own sliders: for extinction, how strongly the dust dims, the size of the texture that holds it, R_V, the reddening law, and its redness; for the glow, its contrast, trim, density and exposure; for density, its density and contrast.',
    file: 'src/layers/interstellarDust/controls/ui/InterstellarDustTuningSectionContainer.tsx',
  },
  {
    heading: 'Stellar streams tuning',
    shows:
      'Each stream is drawn twice, as sharp streaks and as a wide haze; for each, its brightness, size, stretch along the orbit, smallest size on screen and drift. A button puts both back to their defaults.',
    file: 'src/layers/stellarStreams/streaks/ui/StellarStreamsTuningSectionContainer.tsx',
  },
  {
    heading: 'Sgr A* lens tuning',
    shows:
      'The drawn ring of gas round the black hole (its radii, tilt, flicker and colour) and the size of the sky picture that is bent round it.',
    file: 'src/layers/blackHoles/lensing/ui/BlackHoleLensingTuningSection.tsx',
  },
  {
    heading: 'Satellite tuning',
    shows:
      'An ambient light every satellite gets, the size of a dot on screen, and one colour for each satellite group, by constellation or orbit. A button puts them back to their defaults and another copies the changed colours.',
    file: 'src/layers/satellites/controls/ui/SatelliteTuningSection.tsx',
  },
  {
    heading: 'Asteroid tuning',
    shows:
      'Two groups of controls. The first sets the look of one asteroid class at a time, chosen from a list: its colour, how bright it is, the faintest magnitude drawn, and the size and peak of a dot. The second holds what is the same for every class: how much the dots are lifted in brightness, the cap on the dimming of an asteroid lit from behind, and how the field is thinned out as you zoom away. A button puts them back to their defaults and another copies the changed values.',
    file: 'src/layers/asteroids/controls/ui/AsteroidTuningSection.tsx',
  },
  {
    heading: 'Milky Way tuning',
    shows:
      'A switch for which Milky Way is drawn (the point sprites, the smooth analytic field, or both added together). For the points: size, exposure, softness and number. For the field: its exposure, a dust switch and how coarse each of its render targets is.',
    file: 'src/layers/milkyWay/tuning/ui/MilkyWayTuningSection.tsx',
  },
  {
    heading: 'Star catalog tuning',
    shows:
      'How far away stars are still drawn one by one (Detail), how wide the glow of a distant region spreads, the exposure at the near, middle and far camera distances, and a cap on how bright a glow may be. A picker sets the size of the pool of star chunks held in memory; a size the device cannot hold is refused and the reason is shown under it.',
    file: 'src/layers/starCatalog/controls/ui/StarCatalogTuningSection.tsx',
  },
  {
    heading: 'Surface Tiles',
    shows:
      'Near Earth or Mars: how many ground tiles are held and at what depth. Ten buttons fly to test sites, from Søndermarken and Everest to the four Mars rover sites, and three switches tint each tile by its level of detail, flatten the terrain or drop the tiles’ skirts.',
    file: 'src/layers/body/surfaceTiles/debug/ui/SurfaceTileAtlasSection.tsx',
  },
  {
    heading: 'Terrain pick marker',
    shows:
      'The size of the marker drawn where the pointer meets the ground, and the height of the terrain under it.',
    file: 'src/layers/body/terrainPick/ui/TerrainPickMarkerTuningSection.tsx',
  },
  {
    heading: 'Earth tuning',
    shows:
      'Three sliders for Earth: how bright its atmosphere is drawn, how much light the night side keeps, and how wide the Sun’s glint on the oceans is.',
    file: 'src/layers/body/earth/ui/EarthTuningSectionContainer.tsx',
  },
  {
    heading: 'Probe spheres',
    shows:
      'The colour, metalness and roughness of the three mirror spheres that show what a model’s reflection is lit by: one in orbit, one in Søndermarken, one in Jezero crater. The spheres are drawn only with layers=probeSpheres in the link.',
    file: 'src/layers/probeSpheres/spheres/ui/ProbeSpheresTuningSectionContainer.tsx',
  },
  {
    heading: 'Debug Overlays',
    shows:
      'Two pictures laid over the scene: the buffer a click is looked up in, and the stand-in shapes of the orbit trails.',
    file: `${PANEL}/DebugOverlaysSection.tsx`,
  },
  {
    heading: 'Focus moves',
    shows:
      'The duration of an Eased focus move, and the Geodesic move’s pan-against-zoom balance, speed, shortest and longest duration and arrival ease. A move already in flight keeps the values it started with.',
    file: `${PANEL}/FocusMovesTuningSection/FocusMovesTuningSection.tsx`,
  },
  {
    heading: 'Film look',
    shows:
      'The film look’s switch, its letterbox and the letterbox’s ratio (2.39:1 scope by default, down to 9:16 portrait), then two groups. Grade: contrast, black lift, split tone, grain and grain size, vignette, chromatic aberration, edge softness and the anamorphic squeeze. Glow: the firefly cap the Sun may bloom up to, the streak’s threshold, strength, length and blue tint, and the veiling glare.',
    file: `${PANEL}/FilmTuningSection/FilmTuningSection.tsx`,
  },
  {
    heading: 'Shadows',
    shows:
      'The sun shadows of rovers, craft and moons, on themselves and on the ground: a switch to turn them off, the size of each shadow map (512, 1024 or 2048 pixels a side), and how each pixel reads it: a depth bias, a step off the surface, the number of samples (1, 4, 9 or 16) and how far apart they lie.',
    file: `${PANEL}/MeshShadowsSection/MeshShadowsSection.tsx`,
  },
  {
    heading: 'Surface sites',
    shows:
      'A slider that raises or lowers the focused rover, probe sphere or scene on its ground, up to half a metre either way, on top of the ground height worked out for it. Each keeps its own height; with nothing like it in focus, the slider is greyed out. The camera keeps orbiting the unmoved spot.',
    file: `${PANEL}/SurfaceSitesSection/SurfaceSitesSection.tsx`,
  },
  {
    heading: 'Galaxy Provenance',
    shows:
      'How many loaded galaxies have no measured orientation and no measured size, with switches to colour them or to draw only the measured or only the unmeasured ones.',
    file: 'src/layers/galaxyCatalog/provenance/ui/GalaxyProvenanceSection.tsx',
  },
  {
    heading: 'Clips & Tours',
    shows: 'A button for every clip and every step of the long tour, and for the three tours.',
    file: `${PANEL}/ClipTriggersSection.tsx`,
  },
  {
    heading: 'Clip Path Inspector',
    shows:
      'Draws the path a clip will take as a line in the scene, with sliders for its timing and curve, and plays it.',
    file: `${PANEL}/ClipPathInspectorSection.tsx`,
  },
];
