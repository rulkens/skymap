---
paths:
  - "src/**/render/**/*.ts"
  - "src/services/gpu/renderers/**/*.ts"
  - "src/**/*Renderer.ts"
  - "src/**/passes/**/*.ts"
  - "src/**/computes/**/*.ts"
---

**A renderer is data; drawing is functions** (owner rulings 2026-12-21, ADR 0018). No class-like renderers: no closure holding private state, no methods, no `let` in a factory.

- **The value**: `create<X>Renderer(device, opts)` is `createRenderer(device, rendererDef({ label, pipelines, resources }))` (`services/gpu/createRenderer.ts`, `rendererDef.ts`; `rendererDef` refuses any other key). The result is a branded `Renderer<D>` `{ label, device, pipelines, resources }`; only `createRenderer` makes one. `pipelines` is the named record of every pipeline, declared once, keys named for the variant (`back`/`front`). `resources` is a record of `ResourceSpec`s built with the constructors in `services/gpu/resources/` (`uniformBuffer` (`slots` for one buffer sliced per view), `storageBuffer`, `vertexBuffer`, `meshBuffers`, `samplerSpec`, `textureSpec`, `mapLayers`, `{ resizable: true }` on `storageBuffer`/`vertexBuffer`/`uniformBuffer`/`indexBuffer` (a buffer that grows or is replaced: `ensureBufferBytes`, `setBufferData`, `clearBuffer`; usage comes from the role kind plus the named flags `indirect`/`vertex`/`copySource`, never raw `GPUBufferUsage`), `keyed` (GPU objects per key, built lazily), `scratch` (a `Float32Array` or `ArrayBuffer` of a fixed size)); `createRenderer` replaces each with its GPU object. Resource constructors take no label: it derives as `<rendererLabel>.<resourceKey>` (renderer labels are camelCase). Initial contents are part of the spec (`initial`, `TextureContents`, `uniformBytes`) and `createRenderer` writes them, so a factory body is `return createRenderer(...)` and ESLint bans `queue.write*` in `*Renderer.ts` and layer `create.ts`. A helper that touches no pipeline takes `Resourced<D>`, so it accepts a `Renderer` or a `Ready`. A new resource kind needs a materialiser and a `GpuOf` row, never an ad-hoc `device.createBuffer` in a factory; ESLint bans `createBuffer`/`createTexture`/`createSampler` in renderer code (use `gpuBuffer`, `createTextureResource`, `sampler`) and `pipeline()`/`renderPipeline()`/`computePipeline()` calls outside `render/jobs/`. Teardown is `destroyRenderer(renderer)`.
- **The functions**: drawing, dispatching and uploading are free functions, one per file, typed by `DrawFn` / `DispatchFn` / `EncodeFn` / `JobFn` (`@types/rendering/`; the folder names the kind, `renderFolderFunctionKinds.test.ts` enforces it). `drawEarth(pass, earth: Ready<EarthDef>, uniforms, mirrored)`, `setBodyMap(device, layers, kind, bitmap)`. `Ready<D>` is the renderer plus `pipelines`; only `ready()` makes one, and a frame function never calls `pipeline()`. `D` is the def's type (`EarthDef`, written out in `@types/`), `Renderer<EarthDef>` is the value. Shared helpers: `drawMesh(pass, mesh)`, `drawFullscreen(pass, pipeline, bindGroup)`, `sampler(device, SPEC)` (one per spec per device), `bodyMapBindGroup` (cached per current textures). `encode/` holds the functions that take a `GPUCommandEncoder` and open their own passes (`encodeMeshShadows`, `encodeAtmosphereSkyView`).
- **Changing resources**: a resource a function swaps (a committed map, a resized LUT) holds its current GPU object inside its materialised value (`BodyMapLayers.committed`), and only its named setter (`setBodyMap`, `clearBodyMap`) changes it. No `let` in a factory, no closure over mutable state.
- **The file**: a `*Renderer.ts` holds its factory and nothing else. Helpers go to `utils/`, constants to `data/` as `<thing>.constants.ts` (uniform layouts to `render/uniforms/`, sampler specs to `render/samplers/`, texture specs to `render/textures/`, no suffix), pipelines to `render/pipelines/` (one spec per file, named options type in `@types/`), layouts to `render/layouts/`, types to `@types/` (never a `type` nested inside a function). It reads top-down: a header saying what it draws, `pipelines`, `resources`.
- **The folder** (a Layer concern `src/layers/<layer>/<concern>/`, or shared `src/services/gpu/renderers/<name>/`; the same names every time, a folder exists even with one file):

  ```
  <concern>/
    render/
      <x>Renderer.ts      the value: create<X>Renderer(device, opts); a *Pick<X>Renderer.ts beside it borrows its buffers
      draw/               frame functions inside a render pass, take Ready<X>:      draw<X>.ts   (DrawFn)
      dispatch/           frame functions inside a compute pass, take Ready<X>:     dispatch<X>.ts (DispatchFn)
      encode/             functions that open their own passes on a GPUCommandEncoder: encode<X>.ts (EncodeFn)
      jobs/               async work outside the frame (uploads, bakes, mips):      set<X>Map.ts (JobFn)
      pipelines/          one pipeline spec per file, named options:                <name>Pipeline.ts
      layouts/            one bind-group or vertex-buffer layout per file:          <name>Layout.ts
      uniforms/           one uniform-struct layout (over a shader's .structs) per file: <x>Uniforms.ts
      samplers/           one samplerSpec per file:                                 <x>Sampler.ts
      textures/           one textureSpec or texture descriptor per file:           <x>Texture.ts
    passes/  computes/    rows: declare drawRenderers / encodeRenderers, call draw/ and dispatch/
    present/              per-frame values a row computes for a draw (uniform field values)
    utils/                CPU-side work: geometry, tessellation, packing
    data/                 <thing>.constants.ts: formats, tables, tuning constants
    @types/               the def, the renderer type, its options and values
  ```

  A `render/` root holds only `*Renderer.ts`. Shaders stay in `src/services/gpu/shaders/`; uniform and storage struct layouts are not files: they come from the shader (`sphere.wesl?static` `.structs`) through `writeUniforms` / `writeInstances` (`utils/gpu/`). Case by case:

  | case | where it lives |
  | --- | --- |
  | variants the renderer picks | two keys in `pipelines`, one `pipelines/<x>Pipeline.ts` taking `{ cullMode }` |
  | draw + pick | `<x>Renderer.ts` + `<x>PickRenderer.ts`; the pick value borrows the draw value's instance buffer via `source: XRenderer` held outside `resources`, so pick pipelines compile on first hover; `destroyRenderer` frees only what a value created |
  | compute + draw | one renderer; `dispatch/` and `draw/` functions; rows in `computes/` and `passes/` |
  | one renderer, many rows | one `<x>Renderer.ts`; one `draw/`, `dispatch/` or `encode/` function per row |
  | lazy per-key resources | a `keyed` resource, made by `resourcesFor` (a CPU ledger beside it lives in the Layer runtime) |
  | resizable resources, uploads, one-off bakes | `jobs/` (a job may await `r.pipelines.*`; never inside a pass) |
  | fullscreen blit | no `draw/` file: rows call the shared `drawFullscreen` |
  | uniform values | `present/` computes the field values; `draw/` calls `writeUniforms(shader.structs.X.uniform, scratch, values)` |
  | resources shared by renderers (body maps) | the helper in `services/gpu/resources/`, each renderer holds its own instance |

- **Layouts come from the shader**: `render/layouts/<x>Layout.ts` is `bindGroupLayoutOf(shaders, group, overrides?)` over the pipeline's `?static` modules (both stages of a render pipeline), a module-level const, never a hand-written entry list. Draw functions bind by WGSL name: `bindGroup(device, X_LAYOUT, { uniforms: resources.uniforms, skyTex: view })`, so each resource reads next to the shader variable and type it feeds, and TS checks the kind and the names. An `overrides` entry is for what WGSL cannot say (`sampleType: 'unfilterable-float'` for r32float, a `'non-filtering'` sampler, `hasDynamicOffset`, `visibility` for a layout shared across shaders) and carries a `//` reason. Vertex buffers come from the shader the same way: `render/layouts/<x>VertexLayout.ts` is `vertexLayoutOf(VERTEX, 'vs', { stepMode, fields? })` (formats from the WGSL `@location` types, offsets packed in location order, stride rounded to 4; `overrides` with a `//` reason for `unorm8x4`/`float16`), itself a `GPUVertexBufferLayout` a pipeline lists in `buffers`. A draw packs named columns with `writeVertices(device, buffer, LAYOUT, { field: column }, count)`; a pass hands the draw named records, never offsets or a `Float32Array` it packed. No stride or `*_FLOATS` constant repeats the layout: read `LAYOUT.arrayStride`. A module with several compute entry points sharing one module-level layout cannot use `bindGroupLayoutOf` yet (its layout would hold every kernel's bindings), so those stay hand-written. Worked example: `src/layers/blackHoles/lensing/render/layouts/blackHoleLensingLayout.ts` and `draw/drawBlackHoleLensing.ts`.
- **Rows**: `drawRenderers` / `pickRenderers` / `encodeRenderers` return a named record (`{ earth: runtime.earth }`) and the method receives it ready. A row never names a spec and never reaches into `runtime`/`state.gpu` for a renderer. A renderer shared by several rows is declared whole by each row (no facets, no per-row subsets).
- **State**: a renderer holds GPU objects, caches derived purely from them (`keyed` resources), and scratch (`scratch` resources; a uniform struct needs none, `writeUniformBuffer` stages it). No module-level `let`, `Map`, `Float32Array` or `ArrayBuffer` in renderer code (`rendererNoModuleState.test.ts`; a literal data table is fine). Bind groups come from `bindGroup(device, LAYOUT, { name: resource })` (positional `cachedBindGroup` only for the hand-written multi-entry compute layouts), never `device.createBindGroup` (eslint). App facts (what is loaded, which version, how many) come from the store or the asset slots. No call depends on another call having run first (`beginFrame` then `drawTrail`): one function per operation.
- **Specs**: built once at create, never per frame. Spec functions take named options (`earthPipeline({ ...opts, cullMode: 'back' })`).

Enforced by `serviceFilePurity.test.ts` (renderer files, empty allowlist) and `noInlineTypes.test.ts` (any depth). Worked example: `src/layers/body/earth/render/earthRenderer.ts`, `draw/drawEarth.ts`, `pipelines/earthPipeline.ts`, `layouts/{earthLayout,earthVertexLayout}.ts`, `data/`, `utils/concatCubeSphereFaces.ts`, `@types/{EarthDef,EarthRenderer,EarthRendererOptions,EarthPipelineOptions}.d.ts`. Earth writes its uniforms with `writeUniforms` over `render/uniforms/earthSurfaceUniforms.ts`; a new renderer starts there, not from a pack function.
