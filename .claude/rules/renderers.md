---
paths:
  - "src/**/render/**/*.ts"
  - "src/services/gpu/renderers/**/*.ts"
  - "src/**/*Renderer.ts"
  - "src/**/passes/**/*.ts"
  - "src/**/computes/**/*.ts"
---

**A renderer is data; drawing is functions** (owner rulings 2026-12-21, ADR 0018). No class-like renderers: no closure holding private state, no methods, no `let` in a factory. **How to create or change one, file by file: the `renderer` skill (`.claude/skills/renderer/SKILL.md`).**

- **The value**: `create<X>Renderer(device, opts)` is `createRenderer(device, rendererDef({ label, pipelines, resources }))` (`services/gpu/createRenderer.ts`, `rendererDef.ts`; `rendererDef` refuses any other key). The result is a branded `Renderer<D>` `{ label, device, pipelines, resources }`; only `createRenderer` makes one. `pipelines` is the named record of every pipeline, keys named for the variant (`back`/`front`). `resources` holds `ResourceSpec`s from `services/gpu/resources/`: `uniformBuffer` (`slots` for one buffer sliced per view), `storageBuffer`, `vertexBuffer`, `indexBuffer`, `readbackBuffer` (`COPY_DST | MAP_READ` staging a job maps), `meshBuffers`, `samplerSpec`, `textureSpec`, `mapLayers`, `keyed` (GPU objects per key, built lazily), `scratch` (a fixed-size `Float32Array`, `Uint32Array`, `Float64Array` or `ArrayBuffer`), `scratchColumns` (per-field scratch that grows with the record count, read through `columnsFor`). `createRenderer` replaces each spec with its GPU object. Constructors take no label: it derives as `<rendererLabel>.<resourceKey>` (camelCase). `{ resizable: true }` on a buffer constructor makes a `BufferSlot` that grows or is replaced (`ensureBufferBytes`, `setBufferData`, `clearBuffer`); usage comes from the role kind plus the flags `indirect`/`vertex`/`copySource`, never raw `GPUBufferUsage`.
- **Initial contents are part of the spec** (`initial` on a buffer, `TextureContents`); `createRenderer` writes them, so a factory body is `return createRenderer(...)` and ESLint bans `queue.write*` in `*Renderer.ts` and layer `create.ts`. A uniform's `initial` is a typed array you fill with `writeUniforms`. ESLint also bans `createBuffer`/`createTexture`/`createSampler` in renderer code (use `gpuBuffer`, `createTextureResource`, `sampler`) and `pipeline()`/`renderPipeline()`/`computePipeline()` outside `render/jobs/`. A new resource kind is a `ResourceSpec` union member, a `createResource` case (a missing case is a compile error) and a `GpuOf` row. Teardown is `destroyRenderer(renderer)`; a helper that touches no pipeline takes `Resourced<D>`.
- **The functions**: drawing, dispatching and uploading are free functions, one per file, typed `DrawFn` / `DispatchFn` / `EncodeFn` / `JobFn` (`@types/rendering/`; the folder names the kind, `renderFolderFunctionKinds.test.ts` enforces it). `Ready<D>` is the renderer plus `pipelines`; only `ready()` makes one, and a frame function never calls `pipeline()`. `D` is the def's type (written out in `@types/`), `Renderer<D>` the value. `encode/` functions take a `GPUCommandEncoder`, open their own passes and call `dispatch/` ones. Shared helpers: `drawMesh`, `drawFullscreen(pass, pipeline, bindGroup)`, `sampler(device, SPEC)`, `bodyMapBindGroup`.
- **Rows** are `passDef({...})` (`passes/`) and `computeDef({...})` (`computes/`, `encodeRenderers`/`encode`), which type the renderers their draw receives. A pass's `enabled`, `draw`, `pickEnabled` and `drawPick` each take one props object; its `samples` types the `sampled` prop its `draw` receives. `drawRenderers` / `pickRenderers` / `encodeRenderers` return a named record (`{ earth: runtime.earth }`) and the method receives it ready. A row never names a spec and never reaches into `runtime`/`state.gpu` for a renderer. A renderer shared by several rows is declared whole by each row (no facets). A pass name is unique and one line of `src/data/rendering/frameSections.ts` names it (`createLayers` and `checkFrameOrder` throw at boot otherwise).
- **A fact about a GPU object lives on that object.** What a buffer last held (the sampled-trail upload memo) is `BufferSlot.uploaded`, cleared by `clearBuffer`; never a module `Map`, a Layer-runtime field or a flag a caller resets. A resource a function swaps (a committed map, a regrown buffer) holds its current GPU object inside its materialised value (`BodyMapLayers.committed`, `slot.current`), changed only by its named setter. Read `slot.current` at use, never keep it.
- **Per-item data never goes through a fixed-size scratch.** A count that follows the data (trail points, satellites, glints per frame) grows through `scratchColumns` + `columnsFor`; a fixed `scratch` silently truncates (a 512 trail cap slipped in that way).
- **The file**: a `*Renderer.ts` holds its factory and nothing else, read top-down: a header saying what it draws, `pipelines`, `resources`. Helpers go to `utils/`, constants to `data/` as `<thing>.constants.ts`, types to `@types/` (never a `type` nested inside a function). Pipelines: one spec per file in `render/pipelines/`; a spec with variants takes a named options type, a single-variant one is a const.
- **The folder** (a Layer concern `src/layers/<layer>/<concern>/`, or shared `src/services/gpu/renderers/<name>/`; same names every time, a folder exists even with one file):

  ```
  <concern>/
    render/
      <x>Renderer.ts      the value; a <x>PickRenderer.ts beside it is its own value (own buffers)
      draw/ dispatch/ encode/   draw<X>.ts (DrawFn), dispatch<X>.ts (DispatchFn), encode<X>.ts (EncodeFn)
      jobs/               async work outside the frame (uploads, bakes, readbacks): set<X>Map.ts (JobFn)
      pipelines/ layouts/ uniforms/ samplers/ textures/   one spec / layout / struct layout per file
    passes/  computes/    rows
    present/              per-frame values a row computes for a draw
    utils/ data/ @types/  CPU-side work, constants, types
  ```

  A `render/` root holds only `*Renderer.ts`. Shaders stay in `src/services/gpu/shaders/`; struct layouts are not files: they come from the shader (`X.wesl?static` `.structs`).

  | case | where it lives |
  | --- | --- |
  | variants the renderer picks | two keys in `pipelines`, one `pipelines/<x>Pipeline.ts` taking `{ cullMode }` |
  | draw + pick | `<x>Renderer.ts` + `<x>PickRenderer.ts`, each its own `createRenderer` with its own uniform buffers (a pick never rewrites what the frame drew with); `draw<X>Pick` takes the pick renderer and the draw renderer as arguments to read the instance buffer; the row adds `pickRenderers` and `drawPick` |
  | compute + draw | one renderer; `dispatch/`/`encode/` and `draw/` functions; rows in `computes/` and `passes/` |
  | lazy per-key resources | a `keyed` resource made by `resourcesFor` |
  | resizable resources, uploads, bakes | `jobs/` (a job may await `r.pipelines.*`; never inside a pass) |
  | uniform values | the row (or `present/`) computes the values; `draw/` calls `writeUniformBuffer(device, buffer, LAYOUT, values)`, which stages the struct itself (the default, no scratch). `writeUniforms(layout, target, values, byteOffset?)` only to compose into an array you own: `initial` contents, a slotted ring, several structs in one buffer |

- **Layouts come from the shader**: `render/layouts/<x>Layout.ts` is `bindGroupLayoutOf(shaders, group, overrides?, { entry }?)` over the pipeline's `?static` modules (both stages of a render pipeline), a module-level const, never a hand-written entry list. `{ entry }` builds the layout of one entry point of a shared module (only the variables that entry reaches), so a module with several compute entries gets one layout per entry. An `overrides` entry is for what WGSL cannot say (`sampleType: 'unfilterable-float'`, a `'non-filtering'` sampler, `hasDynamicOffset`, `visibility`) and carries a `//` reason. Draw functions bind by WGSL name: `bindGroup(device, X_LAYOUT, { uniforms: resources.uniforms, skyTex: view })`, so TS checks kind and names; it caches one group per exact set of resources (a regrown buffer or resized texture is a new key, so pass what `ensureBufferBytes` returns and a stable view). Never positional, never `device.createBindGroup` (ESLint bans it).
- **Vertex layouts too**: `render/layouts/<x>VertexLayout.ts` is `vertexLayoutOf(VERTEX, 'vs', { stepMode, fields? })` (formats from the WGSL `@location` types, offsets in location order, stride rounded to 4; `overrides` with a `//` reason for `unorm8x4`/`float16`). A draw packs named columns with `writeVertices(device, buffer, LAYOUT, { field: column }, count)`. No stride or `*_FLOATS` constant repeats the layout: read `LAYOUT.arrayStride`. No hand-kept offset table beside a struct either; after a struct or input change run `npm run wesl-types`.
- **State**: a renderer holds GPU objects, caches derived purely from them (`keyed`), and scratch. No module-level `let`, `Map`, `Float32Array` or `ArrayBuffer` in renderer code (`rendererNoModuleState.test.ts`; a literal data table is fine). Every array a row writes is a declared resource (`scratch` / `scratchColumns`) and a helper never hands back a buffer to fill: the same test bans module scratch in `src/utils/gpu/` and the other helper folders (memo caches stay fine). App facts (what is loaded, which version, how many) come from the store or the asset slots. No call depends on another having run first (`beginFrame` then `drawTrail`): one function per operation.
- **Specs** are built once at create, never per frame, and take named options (`earthPipeline({ ...opts, cullMode: 'back' })`).

Enforced by `serviceFilePurity.test.ts` (renderer files, empty allowlist), `noInlineTypes.test.ts` (any depth) and `relativeImportsResolve.test.ts` (a wrong path in a `.d.ts` is invisible to `tsc`).
