---
name: renderer
description: Use when creating or changing a GPU renderer in CosmoMap — a new renderer or pass row, a shader uniform field, a vertex or instance attribute, a bind-group binding, a buffer that grows, a pipeline variant, a pick twin, a compute dispatch, or any draw/pick/encode row. Triggers like "add a renderer", "draw X on the GPU", "add a field to the Earth uniforms", "new instance attribute", "grow this buffer", "pick the dots".
---

# `/renderer` — create or change a renderer

The constraints are in `.claude/rules/renderers.md` (loads when you touch a renderer file); this is
the how, in order. A renderer is data (`createRenderer(rendererDef({ label, pipelines, resources }))`),
drawing is free functions, a row (`passDef`/`computeDef`) names the renderers it uses. ADR 0018 has the why.

## 1. Look first (2 greps before naming anything)

- Does it exist? Core renderers: `src/services/gpu/renderers/<name>/`; Layer ones: `src/layers/<layer>/<concern>/render/`.
  A selection ring existed twice because nobody grepped.
- Names are global and nothing but a boot throw guards them: `grep -rn "'<pass-name>'" src/data/rendering/frameSections.ts src/layers`
  and `grep -rln "create<X>Renderer\|draw<X>\b" src`. Two rows with one name throw in `createLayers`; a symbol clash passes every gate.
- Which Layer owns the fact you draw? State is `state.<slice>` read through `PassState` in a row; grep the slice, not a guessed name.
- The selected thing is `state.selection.select` (also `.hover`, `.focus`): a `SelectionRefBase | null`. Narrow it with
  `isKind<BodyRef>(ref, 'body')` (`src/utils/selection/isKind.ts`; unwrap example `src/layers/structure/markers/present/structureIdOf.ts`).

## 2. Smallest worked example per case (copy the folder shape, not the domain)

| Case | Copy | Rows |
| --- | --- | --- |
| Draw, one uniform buffer, two pipelines | `src/layers/body/terrainPick/` (all of it) | `passes/terrainPickMarkerPass.ts` |
| Draw + pick twin (overlay pick) | `src/layers/satellites/points/render/` (`satellitePointRenderer`, `satellitePickRenderer`, `draw/`) | `passes/satellitesPass.ts` |
| Uniform values from per-frame state | `src/layers/body/earth/` (`render/uniforms/earthSurfaceUniforms.ts`, `draw/drawEarth.ts`; the values are built in `passes/earthPass.ts`) | `passes/earthPass.ts` |
| Instance attributes, per-field columns | `src/services/gpu/renderers/bodies/render/bodyGlintRenderer.ts` + `draw/drawBodyGlints.ts` | `layers/body/glints/passes/bodyGlintsPass.ts` |
| Screen-space billboard/ring + pick twin | ring: `src/services/gpu/renderers/selectionRing/` + shaders `src/services/gpu/shaders/selectionRing/{io,vertex,fragment,fragmentOcclude}.wesl`; pick shader `src/services/gpu/shaders/satellites/points/pick.wesl` via `satellitePickPipeline.ts` | `services/engine/frame/passes/selectionRingPass.ts`, `passes/satellitesPass.ts` |
| Data-driven count (columns that grow) | `src/layers/satellites/points/utils/uploadSatelliteSweep.ts` (`columnsFor`) | |
| Growable GPU buffer (upload job) | `src/layers/asteroids/kepler/render/jobs/uploadAsteroidRows.ts` | |
| Growable buffer a dispatch regrows | `src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluid.ts` | |
| Compute row + draw row | `src/layers/asteroids/kepler/` (`computes/asteroidKeplerCompute.ts`, `render/encode/`, `render/dispatch/`; the draw row is `src/layers/asteroids/points/passes/asteroidsPass.ts`) | |
| Compute layouts per entry point | `src/layers/milkyWay/field/ismMap/render/layouts/` (`bindGroupLayoutOf(..., { entry })`) | |
| Fullscreen | `src/services/gpu/renderers/upsample/` (rows call `drawFullscreen`) | |

Before you add a layout/pipeline/uniform file, read the neighbour in the same `render/` subfolder: its shape is the template.

## 3. Checklists (every file, in order)

Shaders: `src/services/gpu/shaders/<x>/{io,vertex,fragment}.wesl`, imported as `...wesl?static`. Read the `wesl-shaders` skill
before editing one. After ANY bound-struct or vertex-input change: `npm run wesl-types` (about 1 s; regenerates
`src/@types/weslStructs.generated.d.ts`, and `tsc` is red until you do). Never grep that file (huge one-line declarations):
read the struct in the `.wesl` instead.

### New renderer in a Layer
1. Folder `src/layers/<layer>/<concern>/` with `render/ passes/ @types/` (+ `present/ utils/ data/` as needed).
   A `data/` constants file is always `<thing>.constants.ts`; neighbours without the suffix are grandfathered
   (`ALLOWED` in `tests/conventions/constantsFileSuffix.test.ts`), not templates.
2. `@types/<X>Def.d.ts` (`RendererDef<{pipelines}, {resources}>`), `<X>Renderer.d.ts` (`Renderer<XDef>`), options types.
3. Shader files; `npm run wesl-types`.
4. `render/layouts/<x>Layout.ts` (`bindGroupLayoutOf`), `<x>VertexLayout.ts` if it has vertex input, `render/uniforms/<x>Uniforms.ts` (`FRAGMENT.structs.X.uniform`).
5. `render/pipelines/<x>Pipeline.ts` returning a `RenderPipelineSpec`/`ComputePipelineSpec` (named options type in `@types/`).
6. `render/<x>Renderer.ts`: `create<X>Renderer` is only `createRenderer(device, rendererDef({...}))`.
7. `render/draw/draw<X>.ts` typed `DrawFn<XDef, [args]>`: write uniforms/vertices, `bindGroup(device, LAYOUT, {...})`, draw.
8. Row `passes/<x>Pass.ts` with `passDef({ name, drawRenderers: () => ({ x: runtime.xRenderer }), enabled, draw })`;
   a compute row is `computes/<x>Compute.ts` with `computeDef({ ..., encodeRenderers, encode })`.
9. Wiring: `layer.ts` `passes: (runtime) => [...]`; `create.ts` builds the renderer into the runtime; the runtime type
   (`@types/<Layer>Runtime.d.ts`); `destroy.ts` calls `destroyRenderer`. Terrain pick shows all four in `layers/body/`.
10. Draw order: add the pass name to a line in `src/data/rendering/frameSections.ts` (a pass no line names never draws; `checkFrameOrder` throws at boot).
11. Gate: step 5 below.

A core renderer instead lives in `src/services/gpu/renderers/<name>/`, is built by a row in
`src/services/engine/gpuHandles/gpuHandleRegistry.ts` (+ its field in `src/@types/engine/handles/EngineGpuHandles.d.ts`),
and its row is registered in `src/services/engine/frame/passes/index.ts`.

### Add a uniform field
1. Struct in the shader's `io.wesl`/`lib/*.wesl` (padding fields start `_`; no offset comment to keep).
2. `npm run wesl-types`.
3. The values type the draw takes (`@types/<X>UniformValues.d.ts`, or the generated type is enough) and the code that fills it
   (`present/` or the row); tsc lists every writer.
4. Test fixtures of the values object (tsc finds them, e.g. `EARTH_VALUES` in `tests/layers/body/earth/render/earthRenderer.test.ts`).
   Generally: `grep -rn "<TypeOrFactory>" tests/` for every record type or renderer factory you changed.

### Add a vertex or instance attribute (9 files for one f32 on the glints)
1. `io.wesl` (`VSOut`), `vertex.wesl` (`@location(n)` input), `fragment.wesl` if it reads it; `npm run wesl-types`.
2. `render/layouts/<x>VertexLayout.ts` needs nothing (offsets and stride are read from the shader); an `overrides` entry only for a packed format.
3. `@types/<X>Def.d.ts`: one `FloatScratchSpec` column per field, written out by hand.
4. `<x>Renderer.ts`: the matching `scratch({ floats: MAX * components })` (`scratchColumns` when the count is data-driven).
5. `draw/draw<X>.ts`: fill the column, pass it in the `writeVertices(..., { field: column }, n)` record.
6. The record type (`@types/rendering/BodyGlint.d.ts`) and EVERY producer of that record: grep the type name
   (glints: `utils/scene/bodyGlintsOf.ts` and `layers/blackHoles/markers/passes/blackHoleMarkerPass.ts`).
7. Fixtures that build the record (`tests/services/gpu/renderers/bodies/render/bodyGlintRenderer.test.ts`): grep `tests/` for the record type.
8. A pick twin sharing the vertex input (`bodyPickGlintVertexLayout.ts`) reads the same shader; check it still compiles.

### Add a binding
1. Declare the `@group/@binding var` in the WESL module that uses it (name it for the resource).
2. `npm run wesl-types`; the layout (`bindGroupLayoutOf`) follows; tsc then fails at every `bindGroup(...)` for that layout: add `name: resource`
   (tests that call `bindGroup` or hand-build the renderer's resources too: grep `tests/` for the factory).
3. A binding WGSL cannot type (`r32float`, non-filtering sampler, dynamic offset) takes an `overrides` entry with a `//` reason.
4. The resource: add a spec to the Def type and to `resources:` in the renderer.

### Make a buffer growable
1. `storageBuffer({ resizable: true, initialBytes })` (or `vertexBuffer`/`uniformBuffer`/`indexBuffer`); the Def spec type becomes `ResizableBufferSpec`.
2. The writer is a `jobs/` function (`setBufferData`) or a dispatch (`ensureBufferBytes`); it reads `slot.current` at use, never keeps it.
3. Bind the buffer `ensureBufferBytes` RETURNS, not `resources.x`; `bindGroup` keys on buffer identity, so a regrown buffer gets a fresh group by itself.
4. A fact about what you last uploaded goes on `slot.uploaded`, never in a module `Map` or the Layer runtime.
5. Contents are dropped on regrow (`ensureBufferBytes` destroys the old buffer, no copy): rewrite the whole buffer every use.
6. A helper that builds bind groups for both a compute and a draw (`src/layers/flow/streamlines/utils/flowFieldGpu.ts`) takes the count,
   calls `ensureBufferBytes` once and uses its return value for both groups, so the two never bind different generations.
7. Tests that hand-build a renderer with fixed buffers (`tests/layers/flow/streamlines/render/encode/encodeFlow.test.ts`) break: grep `tests/` for the factory.
8. Per-item CPU columns grow through `scratchColumns` + `columnsFor`, never a fixed `scratch` (a 512 trail cap slipped in that way).
9. Every array a row writes is a declared resource (`scratch` / `scratchColumns`); a helper never hands back a buffer to fill (`rendererNoModuleState.test.ts` bans module scratch in `src/utils/gpu/` and kin).

### Add a pick twin
1. `render/<x>PickRenderer.ts` beside the draw renderer: its own `createRenderer`, its own uniform buffers (a pick must not rewrite what the frame drew with), a pipeline into `r32uint`.
2. `draw/draw<X>Pick.ts` takes the pick renderer AND the draw renderer as arguments to read the instance buffer (see `drawSatellitePick`).
3. The row gains `pickRenderers: () => ({ pick: runtime.pickRenderer })` and `drawPick`; `pickTarget: 'overlay'` only for a pick that must beat the body disc under it (satellites, captions); absent means the slab's own target. Pick words: `packPickWord` / `data/selectionEncoding`.
4. Runtime type, `create.ts`, `destroy.ts` for the second renderer.

### Add a compute pass
1. Compute shader; one `bindGroupLayoutOf(MODULE, group, {}, { entry })` per entry point of a shared module.
2. `render/pipelines/<x>Pipeline.ts` (`ComputePipelineSpec`); `render/encode/encode<X>.ts` (`EncodeFn`) opens the compute pass on the row's encoder and calls `render/dispatch/dispatch<X>.ts` (`DispatchFn`, takes the open pass). See `encodeAsteroidKepler.ts`.
3. Row `computes/<x>Compute.ts` (`computeDef`); name it in `frameSections.ts` (`kind: 'compute'` in PRELUDE or a section).
4. CPU readback: a `readbackBuffer(bytes)` resource plus a `jobs/` function that maps it.

## 4. Gates

1. `npm run wesl-types` after any shader struct or input edit (`tests/tools/utils/wesl/weslStructTypes.test.ts` fails when the generated file is stale).
2. `npm run typecheck:fast` (inner loop), `npm run typecheck` before you finish.
3. `npx vitest run tests/conventions tests/utils/gpu tests/services/gpu tests/services/engine/frame` (~25 s). `tests/conventions` catches a wrong
   relative import in a `.d.ts` (tsc does not), a second symbol in a renderer file, a constants file without `.constants.ts`.
4. Layout numbers (sizes, strides, offsets) come from the generator: a test that hard-codes one for a production shader is a bug in the test.
5. eslint + prettier on the files you touched (prettier has no `.wesl` parser; skip those).
6. A shader's runtime compile and the look are not covered by any of these: `npm run shot` (see `tools/shot/README.md`) for the visual, `npm run perf` before and after a perf-relevant change.

More paths by renderer: `reference.md` beside this file.
