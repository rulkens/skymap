# Eye bench

A dev-only page for judging the eye Layer's look up close: the Layer's own renderer
(`src/layers/eye/globe/render/createEyeRenderer.ts`, shaders in `src/services/gpu/shaders/eye/`)
on a dark stage with a free orbit camera, plus one Panel with a pupil-radius Slider. The bench
only hosts the renderer; the look lives in the Layer. It is built like the MCPM workbench: React
shell, RTK slices, sagas, props-only components under `containers/`.

## Open it

- Its own server: `npm run eye-bench` (port 5900), page at `/`.
- The app's dev server, with no extra step: `http://localhost:<port>/packages/eye-bench/`.
- Left drag orbits, right or middle drag pans, the wheel zooms (the MCPM workbench's gestures).
- The query fixes the state, so a link reproduces a view: `?yaw=45&pitch=0&dist=60&pupil=2&labels=1`,
  plus `tx`, `ty`, `tz` for the pan target (mm from the eye centre). `&ui=0` hides the panel, for
  shots of the eye alone; labels stay. The address bar follows the state (debounced `replaceState`).
- Two camera arms, as in the app (`src/camera/`, the app's site arm with the site as data): the body
  arm orbits the eye (the keys above); the site arm is a turntable round a site, `site=fovea&heading=<°>&elev=<°>&range=<mm>`,
  plus `pe`, `pn` for a pan (mm east and north across the retina; a right drag slides it, up to the
  row's 3 mm, and the retina follows the pointer).
  A double-click on the fovea, or the Fovea button, focuses it and flies in: an orbit to straight
  above it, then a dolly down the optical axis through the pupil; the site arm takes over by the
  app's band test. A double-click elsewhere on the eye flies back out the same way, and so does the
  wheel: from about 4 mm out the turntable eases onto the optical axis, upright and unpanned, and at
  13 mm the body arm takes over with the eye focused. Sites are rows of
  `src/camera/data/siteFrames.constant.ts`.
- The panel is generated from the parameter table, `src/params/data/eyeParams.constant.ts`: one row
  per control or readout (id, label, section, kind, range, default, unit, link key). The panel, the
  link, the defaults and the store all read it, so a new knob is one row plus the renderer reading its
  id from `params.values`. Sections: Eye (pupil, labels), Model (one toggle per row of the renderer's
  sub-layer table, `src/layers/eye/globe/data/eyeSubLayers.constant.ts`: `eyeball=0`, `muscles=0`, `retina=0`, `ciliary=0`, `iris=0`, `lens=0`, and `retinaLayers=1` for the OCT patch round the fovea, which the renderer draws anyway once the camera is inside the globe (the toggle forces it on from outside, for cut views); the inner parts are
  plain two-sided colours, seen only through a cut), Cut (one plane: `cut=x|y|z`, `cutmm=<mm from the eye centre>`,
  `cutflip=1` keeps the other half, `cutedge=crisp|rounded|ghost` the edge: a knife edge, a rounded lip
  or a dithered fade past the plane; the shaders discard the removed half and draw the back faces
  as a dark inner wall, clear glass on the cornea), Lighting (the analytic windows or one of
  the HDR environments, `env=<id>`, and its turn about the eye's vertical, `envrot=<deg>`; an
  environment loads when chosen), Camera (reset), Passes (GPU ms of the eye, bloom
  and present passes where the device has `timestamp-query`, frame ms, fps, render size; and the
  app's bloom, `src/services/gpu/passes/encodeBloom.ts`, on the HDR scene before the tone map with
  the app's defaults: `bloom=0|1`, `bloomstr`, `bloomthr`).
- Labels: the app's MSDF label renderer draws the names (`src/anatomy/render/createAnatomyLabels.ts`);
  the leaders and dots are the bench's own small renderer. Parts and anchors are data in
  `src/anatomy/data/eyeParts.constant.ts`.
- Scale bar: the app's `ScaleBar` and `computeScaleInfo`, measured at the orbit target (body arm)
  or the site (site arm), from tens of mm down to µm at the fovea (`src/utils/scale/scaleInfoOf.ts`).

Screenshots: `npm run shot -- '?yaw=45&pitch=0&dist=60&pupil=2#' --url http://localhost:<port>/packages/eye-bench`.

## Layout

- `src/store/` store factory, root reducer and saga, typed hooks (react-redux only here and in App).
- `src/params/` the parameter table and what derives from it (link parse and write, defaults, clamps).
- `src/state/` `paramsSlice` (every table value; gestures arrive as raw pixel deltas and it owns the camera
  maths and limits), `loadSlice`, `foldsSlice` (which panel sections and groups are open), and sagas
  (`load/watchLoadSaga`, `load/watchEnvironmentSaga`, `url/watchUrlSyncSaga`, and
  `folds/watchFoldsSaga`, the one place that touches localStorage: key `skymap.eyeBench.folds.v1`).
- `src/anatomy/` the part table, anchors, label layout and the label and leader renderers.
- `src/render/` presenter, GPU pass timer, the load and per-frame draw. `Viewport` owns the rAF loop
  and reads the store each frame; the GPU objects live in a `resources` bag the store cannot hold.
- `src/ui/` props-only components; `containers/` holds every store touch. The panel is a sidebar on
  the MCPM workbench's grid (`ui/params/panelGrid.module.css`) and shared tokens, blurred over the
  full-window canvas. It reports how far it covers the canvas (`state/cover/coverSlice`, the app's
  `useViewCover`); the app's lens shift then centres the view in what is left, and the labels keep
  to it. In a window 768 px or narrower it stacks under the canvas and covers nothing.
- `tests/conventions/eyeBenchBoundary.test.ts` lists the few files the bench may import from outside
  itself and `packages/shared`: the eye slot and environment URLs, the pupil bounds, `Select`, the app's label renderer, scale bar and bloom, its present and leader shaders.

## Inputs

The same files and the same loading path as the app's eye Layer: `createEyeSlot`
(`src/layers/eye/globe/load/createEyeSlot.ts`) fetches the model and maps through `dataUrl`,
builds the renderer when it commits and destroys it on release; `src/render/loadEyeBenchGpu.ts`
loads that one slot. The files are `public/data/eye/` (built by `npm run build-eye` from
`data/raw/eye/`, see `docs/DATA.md` "Eye"), served by the dev server like any app data and
resolved through the data manifest. A missing file is the slot's error state, shown on the page.

- `eye/whole-eye.glb`: the whole-eye model (1 unit = 1 mm, +z out of the eye, cornea apex at the origin),
  `whole_eye.py`'s shell export: cornea, sclera and optic nerve in node `outer shell`, muscles in nodes of their own.
- `eye/iris-polar-relief.png`: the iris as a polar strip; RGB colour, alpha relief.
- `eye/sclera-disc.png`: the sclera disc map; RGB the deep albedo, alpha the superficial vessels (relief and blood).
- `eye/env/<id>.json` and `<id>.cube.f16`: the HDR environments (Poly Haven, CC0; the panel shows
  the credit while one is chosen), loaded on demand through `eyeEnvironmentUrls`.

The Python generators for the maps and environments are in `scripts/` (how they are made:
`scripts/README.md`).
