# Pipelines as data — plan

Spec: [`../../specs/completed/2026-12-20-pipelines-as-data-design.md`](../../specs/completed/2026-12-20-pipelines-as-data-design.md).
Two PRs:

- **Prep PR:** Tasks 1–2, with no behaviour change.
- **Migration PR:** Tasks 3–11, branched from the merged prep.

Perf gate: `npm run phone -- boot` only (Task 11).

## Prep PR

### Task 1: Spec types, materialiser, layout constructor

**Files:**

- create, under `packages/shared/src/@types/rendering/pipelines/`: `ShaderSource.d.ts`, `StageSpec.d.ts`,
  `BindGroupLayoutSpec.d.ts`, `PipelineLayoutSpec.d.ts`, `RenderPipelineSpec.d.ts`,
  `ComputePipelineSpec.d.ts`;
- create, under `packages/shared/src/services/gpu/pipelines/`: `renderPipeline.ts`, `computePipeline.ts`,
  `bindGroupLayout.ts`, `bindGroupLayoutSpec.ts`, `shaderModule.ts` (the module cache, internal to the
  materialiser), `pipelineLayout.ts` (spec → `GPUPipelineLayout | 'auto'`, internal);
- modify: `eslint.config.js`;
- create: `tests/packages/shared/services/gpu/pipelines/materialiser.test.ts`.

**Contract:** the types and signatures in the spec, "Spec types" and "Materialiser", verbatim.

- `BindGroupLayoutSpec` carries `readonly __brand: 'BindGroupLayoutSpec'`. Only `bindGroupLayoutSpec(label,
  entries)` makes one: it returns a frozen object.
- The caches are `WeakMap<GPUDevice, WeakMap<key, value>>`, keyed by the `ShaderSource` or
  `BindGroupLayoutSpec` object.
- Modules are created through `createShaderModuleWithDevLog(device, source.code, source.label)`
  (`packages/shared/src/services/gpu/shaderCompileLogger.ts:25`).
- `renderPipeline` and `computePipeline` call `device.create{Render,Compute}PipelineAsync`, and build
  `layout` as `'auto'` or `device.createPipelineLayout({ label: spec.label + '-layout', bindGroupLayouts:
  spec.layout.map(l => bindGroupLayout(device, l)) })`.

**ESLint** (`eslint.config.js`, `no-restricted-syntax`, all of `src/` and `packages/shared/src/`): ban
`:function CallExpression[callee.name='bindGroupLayoutSpec']`, with the message "Layout specs are
module-level consts (one source of entries per layout)".

**Tests** (fake device objects inline; Task 3 brings the shared one later):

- `bindGroupLayout returns one object per spec per device`: the same spec twice gives `toBe`. A second
  device gives a different object.
- `renderPipeline compiles asynchronously with a layout built from the specs`: the fake records that
  `createRenderPipelineAsync` was called, `createRenderPipeline` was not, and the descriptor's layout
  wraps `bindGroupLayout`'s objects in order.
- `'auto' layout passes through`: the descriptor's layout is `'auto'`.
- `one shader module per source per device`: two specs sharing a `ShaderSource` make one
  `createShaderModule` call.

### Task 2: Shared layouts as spec consts; deps fields removed

**Files:**

- rewrite: `src/services/gpu/bindGroupLayouts/{fade,focus,source}Uniforms.ts`, each exporting
  `{FADE,FOCUS,SOURCE}_UNIFORMS_LAYOUT = bindGroupLayoutSpec(label, entries)` with the existing label and
  entries;
- delete: `src/@types/rendering/{Fade,Focus,Source}UniformsBgl.d.ts`;
- modify: every file `rg -l 'fadeBgl|sourceBgl|focusBgl|FadeUniformsBgl|SourceUniformsBgl|FocusUniformsBgl|create(Fade|Source|Focus)UniformsBgl' src tests packages`
  lists (38 in src, 21 in tests at plan time). That includes:
  - `EngineGpuHandles.d.ts`, `GpuHandleConstructDeps.d.ts`, `GpuHandleKey.d.ts`, `LayerCoreDeps.d.ts`;
  - `VolumeFieldRendererDeps.d.ts`;
  - `engine.ts:163-165`, `initGpu.ts:67-69,89-91`, `wireInput.ts:49-51`;
  - `buildSwapRenderers.ts`, `createLayers.ts`, `gpuHandleRegistry.ts`;
  - `dummyFade.ts`, `createFocusUniformBuffer.ts`.

**Contract:**

- No shared layout object lives on `state.gpu` or in deps.
- A pipeline layout that includes one, while still a `GPUPipelineLayoutDescriptor` until Task 5–9 converts
  its file, uses `bindGroupLayout(device, FOCUS_UNIFORMS_LAYOUT)`.
- A bind group against it uses the same call.
- Rewrite the `focusUniforms.ts` header: the "one object built at bootstrap is threaded…" paragraph
  becomes "one spec; WebGPU accepts any layout with equal entries, the const keeps them single-sourced".

No new test: a type sweep. The existing renderer tests keep passing with `bindGroupLayout` over their
fake device. **Done when** `rg 'fadeBgl|sourceBgl|focusBgl' src` is empty and a desktop `npm run shot`
at the default pose matches main.

## Migration PR

Each conversion task (5–9) is the same move, applied file by file:

- **Spec sibling.** Add `<renderer>Pipelines.ts` next to the factory. It holds:
  - the `ShaderSource` consts (`{ label, code }` from the existing `?static` import);
  - the layout spec consts (`bindGroupLayoutSpec`);
  - the pipeline specs, as consts, or as functions of the per-instance values (target format, constants,
    variant).
- **Factory.** It awaits `renderPipeline` / `computePipeline` for all its pipelines in one
  `Promise.all([...])`, inline, with no `…P` promise variables, and destructures the result.
- **Bind groups** use `bindGroupLayout(device, SPEC)` for explicit layouts and `pipeline.getBindGroupLayout(i)`
  for `'auto'`.
- **Kept as they are:** labels, entry points, constants, blend, depth, primitive, vertex layouts and
  `'auto'`. The diff moves descriptors; it does not change them.
- **Tests** of the file switch to `tests/helpers/gpu/fakeGpuDevice.ts` and drop their hand-written mock.
  A test that asserted nothing about pipelines keeps its assertions.

All conversion tasks: **review: yes**. The specs are the TS↔WGSL contract (bindings, entry points,
formats).

### Task 3: Shared fake GPU device with the compatibility check; loud validation errors

**Files:**

- create: `tests/helpers/gpu/fakeGpuDevice.ts`, `tests/helpers/gpu/fakeGpuDevice.test.ts`;
- modify: `src/services/engine/phases/initGpu.ts`.

**Contract:**

```ts
function fakeGpuDevice(): GPUDevice & { readonly calls: FakeGpuCalls };
```

- It covers the methods the materialiser and the factories call: buffers, textures, samplers, bind
  groups, the four `create*` that the materialiser uses, `queue.writeBuffer`, and command encoder →
  render or compute pass.
- Every created object records its descriptor.
- Pass encoders keep the current pipeline. `setBindGroup(i, bg)` throws unless one of these holds:
  - the pipeline's layout is explicit and its group `i` layout has entries deep-equal to `bg`'s layout;
  - the pipeline's layout is `'auto'` and `bg`'s layout `===` the object that the pipeline's
    `getBindGroupLayout(i)` returned.
  - The thrown message names both labels.
- `initGpu`: `device.addEventListener('uncapturederror', e => console.error(...))` with `e.error.message`.

**Tests:**

- `setBindGroup accepts a bind group from an equal-entries copy of the pipeline's layout`
- `setBindGroup throws on drifted entries`
- `setBindGroup throws when an 'auto' pipeline gets a bind group built from an explicit layout`
- `setBindGroup accepts an 'auto' pipeline's own getBindGroupLayout`

### Task 4: Runtime helpers take their pipeline

**Files:**

- `src/services/gpu/lib/generateMipChain.ts`, `src/services/gpu/lib/prefilterCubeGgx.ts`, plus a
  `mipChainPipelines.ts` and a `prefilterCubeGgxPipelines.ts` beside them;
- callers:
  - `meshBodyRenderer.ts:420`;
  - `earthRenderer.ts:295,332`;
  - `cloudShellRenderer.ts:212`;
  - `texturedBodyRenderer.ts:281,318`;
  - `finishCubemapCapture.ts:20`, with the factory that owns the capture probe;
- their tests.

**Contract:**

- `generateMipChain(device, texture, pipeline: GPURenderPipeline): void` and
  `prefilterCubeGgx(device, cube, pipeline): void`.
- `mipChainPipeline(format: GPUTextureFormat): RenderPipelineSpec`.
- Owners compile the pipelines for their texture formats when they are constructed.
- Call sites stay synchronous.

**review: yes**

### Task 5: `src/services/gpu/renderers/`

**Files:** `bodies/{bodyGlint,bodyPick,meshBody,orbitTrail,sampledTrail}Renderer.ts` ·
`cubeFaceBlit/cubeFaceBlitRenderer.ts` · `devTools/debugLineRenderer.ts` ·
`domeResample/domeResampleRenderer.ts` · `labels/{labelPick,label}Renderer.ts` ·
`labels3d/label3DRenderer.ts` · `letterbox/letterboxRenderer.ts` ·
`occlusionMask/occlusionMaskRenderer.ts` · `selectionRing/selectionRingRenderer.ts` ·
`volumeField/volumeFieldRenderer.ts`, each with a `…Pipelines.ts` sibling and its tests.
`bodyPickRenderer.ts:289 makePointPipeline` becomes a spec function.

### Task 6: `src/layers/milkyWay/`

**Files:**

- `cloud/render/milkyWayCloudRenderer.ts`, `create.ts`;
- under `field/`:
  - `dustCdf/render/createIsmMapDustCdfScan.ts`;
  - `ismMap/render/createIsmMap{FluidRunner,Orientation,Output,RingReduce}.ts`;
  - `pipelines/render/create{BubblePresentPipeline,FieldPipelines}.ts`;
  - `placement/render/createIsmMapPlace{ArmCloud,ArmSpurCloud,DigVeil,Dust}.ts`;
  - `render/bakeVolumeTexture.ts`;
- `picking/render/milkyWayPickRenderer.ts`;
- their siblings and tests.

The 7 variants in `createFieldPipelines.ts:78` become spec functions.

### Task 7: `src/layers/body/`

**Files:**

- `atmosphere/render/{aerialPerspective,atmosphereShell}Renderer.ts`;
- `clouds/render/cloudShellRenderer.ts`, `earth/render/earthRenderer.ts`;
- `rings/render/ringRenderer.ts`, `spheres/render/{planet,texturedBody}Renderer.ts`;
- `surfaceTiles/patch/render/surfaceTileRenderer.ts`;
- `terrainPick/render/terrainPickMarkerRenderer.ts`;
- their siblings and tests.

After Task 4.

### Task 8: catalog layers

**Files:**

- `starCatalog/{resolvedStars/render/starRenderer,seededStars/render/starPointRenderer}.ts`;
- `starCatalog/survey/render/{starAggregateUpsample,starCatalogPickRenderer,starCatalogRenderer}.ts`;
- `galaxyCatalog/disks/{procedural/render/proceduralDiskRenderer,quad/render/instancedQuadRenderer}.ts`;
- `galaxyCatalog/pointSprites/render/{galaxyPick,galaxyPoint}Renderer.ts`;
- `stellarStreams/streaks/render/{stellarStreams,stellarStreamsRibbonPick}Renderer.ts`;
- `asteroids/{kepler/render/asteroidKeplerSolver,points/render/asteroidPointRenderer}.ts`;
- `satellites/points/render/satellitePointRenderer.ts`;
- their siblings and tests.

`starCatalogRenderer.ts:110 makePipeline` becomes a spec function.

### Task 9: Remaining layers, passes, compute services

**Files:**

- layers:
  - `blackHoles/lensing/render/blackHoleLensingRenderer.ts`;
  - `constellations/figures/render/constellationRenderer.ts`;
  - `cosmicHorizon/horizon/render/horizonShellRenderer.ts`;
  - `cosmicWebFilaments/filaments/render/filamentRenderer.ts`;
  - `flow/streamlines/render/flowFieldRenderer.ts`;
  - `lightTime/spheres/render/lightTimeSpheresRenderer.ts`;
  - `localBubble/shell/render/localBubbleRenderer.ts`;
  - `structure/markers/render/structureMarkerRenderer.ts`;
  - `zoneOfAvoidance/shell/render/zoneOfAvoidanceRenderer.ts`;
- passes: `src/services/gpu/passes/{additiveUpsample,bloomPyramid,pickDebugOverlay}.ts`;
- compute services: `src/services/gpu/octree/octreeCutGpu.ts`,
  `src/services/engine/galaxyGenerator/v1/createGenerationPipelines.ts`;
- their siblings and tests.

### Task 10: Compositor prewarm; the ratchet

**Files:**

- `src/services/gpu/passes/compositor.ts` and a new `compositorPipelines.ts`;
- `src/services/engine/gpuHandles/gpuHandleRegistry.ts:54`;
- `eslint.config.js`;
- `tests/services/gpu/passes/compositor.test.ts`.

**Contract:**

```ts
function createCompositor(init: { device: GPUDevice; formats: readonly GPUTextureFormat[] }): Promise<Compositor>;
```

- It compiles every `CompositeBlend` × {film, plain} × `formats` up front.
- `draw` looks keys up only (`compositor.ts:190-205` loses its create).
- `formats` is the swap format plus every render-target format that a composite step can target
  (`executeFrame.ts:431,470` read them through `renderTargets.specOf`).
- The compositor row becomes `rebuildOnSwapFormat`.

ESLint `no-restricted-syntax` bans member calls `createRenderPipeline`, `createRenderPipelineAsync`,
`createComputePipeline`, `createComputePipelineAsync`, `createShaderModule`, `createBindGroupLayout` and
`createPipelineLayout`.

- It applies across `src/**` and `packages/shared/src/**`.
- It excludes `packages/shared/src/services/gpu/pipelines/**` and `shaderCompileLogger.ts`.
- `packages/mcpm-workbench/**` is outside the rule.

**Test:** `every composite step of the default frame program has a prewarmed pipeline`. Build the default
frame program, collect its composite steps' `(blend, film, dest format)`, and expect each key in the
compositor's prewarmed set. **review: yes**

### Task 11: Measure and record

- `npm run phone -- boot --url <preview>`, 3 cold runs, against the baseline in the spec.
- Write the median numbers into the PR body and `project_onboarding_boot_speed.md`.
- Desktop smoke check, owner's verdict: boot, HDR on, HDR off, rapid toggle, with no console
  `uncapturederror`.

Neutral or negative numbers halt the landing (the owner's ruling).

### Task 12: Shared `bufferEntry`; sweep inline buffer entries

Owner ruling 2026-12-21: no `'auto'` layouts, in this PR (Tasks 12–14). Helper shape: controller's call.

**Files:**

- create: `packages/shared/src/services/gpu/pipelines/bufferEntry.ts`, with a test beside the materialiser tests;
- modify: every `…Pipelines.ts` (and `bindGroupLayouts/*.ts`) with an inline `{ binding, visibility, buffer: { type } }` entry, as `rg "buffer: \{ type: '" src packages/shared/src` lists them (74 lines, 47 files at plan time). This excludes the files Task 13 owns;
- modify: `src/services/gpu/octree/octreeCutGpuPipelines.ts`, deleting its local `bufferEntry`, `computeEntry` and `drawEntry`.

**Contract:**

```ts
function bufferEntry(binding: number, visibility: GPUShaderStageFlags, type: GPUBufferBindingType): GPUBindGroupLayoutEntry;
```

- Entries with extra buffer fields (`hasDynamicOffset`, `minBindingSize`) stay literal.
- No test beyond one: `bufferEntry` builds the entry WebGPU expects.
- Entries must stay byte-identical. The fake-device tests catch drift.

### Task 13: Explicit layouts for every `'auto'` pipeline

**review: yes**

**Files:**

- **13a, Milky Way:**
  - `src/layers/milkyWay/{cloud,picking}/render/*Pipelines.ts` and their renderers;
  - under `field/`: `{dustCdf,ismMap,pipelines,placement}/render/*Pipelines.ts` and `field/render/bakeVolumePipelines.ts`;
  - the `create*` factories, `encodeSplatPass.ts` and `createFieldPipelines.ts` that call `getBindGroupLayout`.
- **13b, the rest:**
  - `src/layers/asteroids/kepler/render/asteroidKepler{Pipelines,Solver}.ts`;
  - `src/layers/body/atmosphere/render/aerialPerspectivePipelines.ts` and `@types/AtmosphereShellRenderer.d.ts`;
  - `src/services/engine/galaxyGenerator/v1/{generationPipelines,createGenerationPipelines,encodeGeneration}.ts`.
- **Both:** their tests. Use `bufferEntry` for the plain buffer entries.

**Contract:**

- **Layouts.** Each `'auto'` pipeline gets module-level `bindGroupLayoutSpec` consts, one per `@group` its WGSL declares, named for what the group holds.
- **Entries.** They mirror the shader's declarations exactly: binding numbers; visibility, meaning every stage that uses the binding; and buffer type. For textures, the `sampleType` (`float`, `unfilterable-float`, `uint`, `depth`), `viewDimension` and `multisampled`. For storage textures, `access`, `format` and `viewDimension`. For samplers, the type (`filtering`, `non-filtering`, `comparison`).
  - Bindings the shader declares but its entry point never uses must still be listed. That is why `'auto'` broke here before.
- **Shared groups.** Pipelines that share a group with identical entries share one const.
- **Bind groups.** Every `pipeline.getBindGroupLayout(i)` becomes `bindGroupLayout(device, SPEC)`.
- **Order.** Bind groups that waited for the pipeline only because of `'auto'` move to construction, where the code allows it without other changes.

**Test:** the existing draw and dispatch tests now go through the fake's entry check. No new test per file.

**Done when** `rg "layout: 'auto'|getBindGroupLayout\(" src packages/shared/src` finds nothing, and a real-GPU boot logs no pipeline or validation errors at:

- the default pose;
- a Milky Way field pose (v2 field on);
- the ISM map;
- an asteroid pose;
- a galaxy-generator pose.

Check them with `npm run shot -- '<link>' --url http://localhost:5173` and look for `page webgpu:` lines.

### Task 14: Retire `'auto'`

**Files:**

- `packages/shared/src/@types/rendering/pipelines/PipelineLayoutSpec.d.ts`, which becomes `readonly BindGroupLayoutSpec[]`;
- `pipelineLayout.ts`, which drops the `'auto'` branch;
- `tests/helpers/gpu/fakeGpuDevice.ts`, which drops its `'auto'` path and the matching test;
- `eslint.config.js`, which adds `Property[key.name='layout'][value.value='auto']` and `getBindGroupLayout` member calls to the ban;
- the spec doc, at "Spec types", "Materialiser", "Layout-compatibility guard" and "Left alone".

**Done when** typecheck and lint pass.

### Task 15: `?static` imports yield a `ShaderSource`

Owner ruling 2026-12-21, ask EWj5: in this PR.

**Files:**

- `src/@types/wesl.d.ts`: the default export becomes `ShaderSource`;
- `weslStaticPlugin`: find it from `vite.config.ts` and `vitest.config.ts`. It emits `export default { label, code }`, where `label` is the `.wesl` path relative to the shaders root;
- every `?static` importer: 242 imports across `src`, `packages` and `tools` at plan time.

**Contract:**

- In each `…Pipelines.ts`, the module-level `const X: ShaderSource = { label, code: xCode }` is deleted, and the import itself is the `ShaderSource`: `import VERTEX from '…/vertex.wesl?static'`.
- Consumers that need the string (tools, the mcpm-workbench, tests, `createShaderModuleWithDevLog` callers) read `.code`.
- One object per `.wesl` file means the materialiser's module cache dedupes across files. Two renderers importing the same shader get one `GPUShaderModule`.

**Test:** `the same .wesl imported from two files yields one object` (the plugin's module identity).

**Done when** `rg ": ShaderSource = \{" src` finds nothing.

### Task 16: The fake device checks layouts against the linked WGSL

**review: yes**

**Files:**

- `tests/helpers/gpu/fakeGpuDevice.ts`;
- a WGSL declaration reader in `tests/helpers/gpu/` (use the `wesl` package's parser if it exposes declarations, otherwise a narrow regex over `@group(g) @binding(b) var…` lines with a test of its own);
- fixes to any spec the check exposes.

**Contract:** on `create{Render,Compute}Pipeline{,Async}` with an explicit layout, the fake reads the bindings declared in each stage module's code, then throws, naming the pipeline and the binding, when either of these fails:

1. **Kind match on declared entries:** every layout entry that has a declaration at the same `@group/@binding` matches its kind (a layout may be a superset: the WESL linker tree-shakes the rest):
   - `var<uniform>` ↔ `'uniform'`, `var<storage, read>` ↔ `'read-only-storage'`, `var<storage, read_write>` ↔ `'storage'`;
   - `texture_*` ↔ `texture` with a matching `viewDimension`, `multisampled` and depth-vs-colour `sampleType`;
   - `texture_storage_*<fmt, access>` ↔ `storageTexture` with a matching `format` and `access`;
   - `sampler` / `sampler_comparison` ↔ the sampler `type`.
2. **Used → entry:** every binding statically used by the pipeline's entry point (functions reachable from it) has an entry in the layout at that `@group`.

Visibility is not checked.

**Tests:**

- `the fake rejects a layout entry whose kind differs from the WGSL declaration`;
- `the fake rejects a used binding the layout omits`;
- `the fake accepts a declared but unreferenced binding the layout omits`;
- `the fake accepts a layout that omits a binding only another entry point uses`.

Every existing renderer test that builds a pipeline now runs the check, spec-function variants included.

**Done when** the full `tests/` suite passes with the check on.

### Task 17: Backlog the three smaller items

This is a controller inline edit: three `docs/BACKLOG.md` lines, each with a detail file at `docs/backlog/2026-12-21-<slug>.md`:

- typed bind groups checked against the spec (a tuple-typed `bindGroupLayoutSpec`, and `bindGroup(device, SPEC, resources)`);
- capability-selected specs, so that dual-source devices compile no multiply/add pair;
- samplers as spec consts with a per-device cache.

### Task 18: The dev tools build pipelines through the materialiser

Owner ruling 2026-12-21: the dev tools convert too, and the lint scope extends to them. This supersedes the earlier "`mcpm-workbench` untouched" deferral.

**Files:** the 19 files with raw pipeline calls at plan time (71 calls; `rg "\.(createRenderPipeline|createComputePipeline|createRenderPipelineAsync|createComputePipelineAsync|createShaderModule|createBindGroupLayout|createPipelineLayout)\(" tools packages/mcpm-workbench/src`):

- `packages/mcpm-workbench/src/`: `RenderGraph`, the five `render/passes/*Pass.ts`, `sim/createMcpmHarness`, `sim/sort/createAgentSort`, `state/scene/watchSceneSaga`, and `utils/gpu/createStorageBindGroupLayout`, which is deleted in favour of specs;
- `tools/galaxy-renderer/src/engine/`: `sprites/createCloudPipelines`, `field/createArmRidgeDebugSample`, `post/createGradePipeline`, and the `createGalaxyEngine` bind-group site;
- `tools/flow-workbench/src/engine/RenderGraph`;
- `tools/scene-workbench/src/render/`: `texturedMesh`, `splat`, `outlineOverlay`, `lidarPoint` and `sceneCameraUniform`;
- `eslint.config.js`.

**Contract:**

- The same shape as `src`: module-level `bindGroupLayoutSpec` consts, `renderPipeline` / `computePipeline` (async), `bindGroupLayout(device, SPEC)` for bind groups, and `bufferEntry`. No `'auto'` and no `getBindGroupLayout`.
- Specs sit in a sibling `<name>Pipelines.ts` wherever a file builds more than one pipeline.
- Factories that become async are awaited by their callers. Tools have no planner, so a tool awaits at setup; no `lazyCompile`.
- The pipeline ban (`no-restricted-syntax`, with the Task 14 additions) also applies to `tools/**` and `packages/mcpm-workbench/src/**`. The tools block already sets `no-restricted-syntax`, and a later block replaces the rule wholesale, so the selectors merge into one shared constant.

**Done when:**

- the `rg` above finds nothing outside `packages/shared/src/services/gpu/pipelines/`;
- `npx eslint tools packages/mcpm-workbench/src` is clean;
- `typecheck:fast` is clean;
- the tool tests pass;
- each tool loads in a real browser without WebGPU errors (`galaxy-renderer:probe`, plus a page load of mcpm, flow and scene workbench).

### Task 19: Every pipeline compiles on first use, gated by the frame executor

**Rulings:**

- **GwEJ:** every pipeline compiles on first use.
- **cDHX:** passes declare their pipelines, and the executor gates and votes. This is the owner's own proposal, and with it the owner consents to `ContentPass` and `ContentCompute` gaining a declaration.
- **Idle prewarm is left open:** the owner will test how first use feels. Do not add a prewarm.

**Why:**

- **Phone, main preview vs branch:** the splash buttons enable at 3.7–4.0 s on the branch, against 1.2–1.5 s on main. The cause is that boot awaits every layer's compiles before `wireSlots` dispatches `loading`.
- **Desktop measurement:** 130 compiles (106 labels) run before the buttons enable, but the boot view draws only about 36 labels. The 70 labels never drawn are 58% of the summed compile time.
- **Duplicates:** 24 of the 130 compiles are duplicates, because spec functions return a fresh object per call (`mipBlit` 8 times, `body-glints` 5 times, `additiveUpsample` 4 times, `orbit-trail-ribbon` 3 times, labels and structure markers twice each).

**Contract:**

1. **Specs are keyed by content.** A spec function may return a fresh object per call. `specKey(spec)` (`packages/shared/src/services/gpu/pipelines/specKey.ts`) walks a spec generically (primitives by value, arrays and plain objects by structure with sorted keys, `ShaderSource` by an id interned from its code) and caches the string per spec object, so equal specs share one compile.
   ```ts
   export function specKey(spec: object): string;
   ```
2. **A per-device pipeline cache keyed by `specKey`.** It replaces `compilesInFlight` and `lazyCompile`, which are deleted. `renderPipeline` and `computePipeline` stay as the async door for jobs and tools, and they return the cached promise, so a job and a row share one compile.
   ```ts
   export type PipelineSpec = RenderPipelineSpec | ComputePipelineSpec;
   export function pipelineReady(device: GPUDevice, spec: PipelineSpec): boolean; // starts the compile on the first call
   export function pipeline(device: GPUDevice, spec: RenderPipelineSpec): GPURenderPipeline; // throws if not ready: a missing declaration
   export function computePipelineOf(device: GPUDevice, spec: ComputePipelineSpec): GPUComputePipeline; // the same, for compute
   ```
   A failed compile logs once, is never retried, and stays not ready.
3. **Declarations on rows (Layer contract):**
   - A row names its renderers, never their pipelines: `ContentPass.drawRenderers(state, view)`, `pickRenderers(state, view)` beside `drawPick`, and `ContentCompute.encodeRenderers(state)`. Each returns `readonly (Renderer | null | undefined)[]`.
   - `Renderer.pipelineSpecs` lists every pipeline a renderer's own draw fetches, built once at create. A renderer that serves several rows hands each row a facet (its own `Renderer`: atmosphere `facets`, meshBody `contact`/`shadow`, starCatalog `leaf`/`aggregate`/`cut`, flow `compute[mode]`, domeResample `occlusion`, and `pick`, `levels`, `impostor`, `occlude`/`mask` for variants).
   - The row factories (`UpsamplePassRow`, `ScalarVolumePassRow`, `LabelsPassRow`) fill in the declaration for their rows.
4. **The executor gates and votes:**
   - `executeFrame`, at the `enabled` filter, about line 295, skips a row whose declared renderers' pipelines are not all `pipelineReady` (`renderersReady`), and records a frame vote `pipelinesPending`.
   - The same applies to `ContentCompute` steps.
   - The composite and copy steps check the compositor variant for their (blend, tone, dstFormat), and a skipped composite does not present.
   - `bloom` checks its specs.
   - `pickProgram`, about line 334, does the same with `pickRenderers`. A pick whose pipeline is not ready yet misses.
   - In `runFrame`, `pipelinesPending` holds both awake and loading. It replaces `pipelinesCompiling`, keeping the reason `'pipelines compiling'`.
5. **Renderers never await or gate:**
   - A draw fetches `pipeline(device, SPEC)` synchronously.
   - Factories that await only compiles become sync, and their callers drop the `await`.
   - `Layer.create` stays async.
   - Event-driven jobs (mip chains, galaxy generation, ISM bakes, prefilter, the capture star-cut) `await renderPipeline(...)` / `computePipeline(...)` at job time.
   - A path outside the executor that draws per frame (`drawPickDebugOverlay`) checks `pipelineReady` itself.
6. **The compositor and bloom compile on first use.** Delete `compositorVariants.ts` and the compositor's precompile, along with `rebuildOnSwapFormat` for a row whose only job was to precompile.
7. **Tools** keep `await renderPipeline(...)` at setup, now through the cache.

**Tests:**

- `two equal specs built separately resolve to the one compile`, and `specs that differ in a blend factor, a constant or the shader compile apart`;
- `pipelineReady starts one compile, is false until it lands, then true`;
- `a failed compile is never retried and stays not ready`;
- `the executor skips a row whose pipeline is compiling and votes pipelinesPending`;
- `the executor draws the row once its pipeline lands`;
- `pick skips a pass whose pick pipeline is compiling`.

Renderer tests drop their compile assertions, so a renderer test stays a draw test.

**Done when:**

- no `await renderPipeline` / `await computePipeline` remains on the path from `createLayers` to `wireSlots`;
- `lazyCompile` and `compilesInFlight` are gone;
- `ContentPass.drawRenderers` is required;
- typecheck, lint and the full test suite pass;
- the shots at the default pose and at `#focus=body-earth` match;
- phone, main preview vs branch preview, 3 interleaved cold boots: `ctaReady` is within 0.2 s of main's, and the longest freeze is no worse than 1.36 s.

**Docs:**

- spec and ADR 0018, edited in place: the Decision says "first use, gated by the executor"; the Rejected list gains "await at boot", with the numbers above;
- `docs/RENDERER.md`: a landmine entry saying that a row must declare every pipeline it draws, or `pipeline()` throws.

### Task 20: The atmosphere bake runs on first show, with parallel multi-scatter rays

Owner ruling 2026-12-21, ask Wsv2: bake on first show plus a parallel multi-scatter shader, in this PR as its own commits.

**Why:** the remaining 1.3 s boot freeze on the phone is the `atmosphere-startup-bake` submit (`atmosphereShellRenderer.ts`, about lines 375–401).

- It is real GPU work, about 150 ms per body. A 1×1 warm-up dispatch took 31–35 ms and changed nothing.
- The cost is linear in body count, and 9 bodies are baked.
- The boot view draws one atmosphere, Earth's.
- `multiScatterLut.wesl` runs each texel's 64 rays × 20 steps serially in one thread, which makes 1,024 threads per body.

**20a: parallel multi-scatter.**

- One workgroup per texel, with `SQRT_SAMPLES²` = 64 threads, one ray each. `lum` and `fms` are summed in `var<workgroup>` memory, and one thread writes the texel.
- The dispatch becomes (32, 32) workgroups.
- The math per ray is unchanged.

**Verification:**

- On a real GPU, read back the LUT from the old and the new shader for Earth and Jupiter. The maximum relative difference must be below 1e-3, with only summation order differing. Use a scratch Playwright page against the dev server; this is not a unit test.
- On the phone, measure the per-body bake time before and after.

**20b: bake on first show.**

- The startup-bake block is deleted.
- The renderer exposes `ensureBaked(encoder, bodyId)`, which encodes that body's transmittance and multi-scatter passes once.
- Every encode that reads a body's LUTs calls it first, in the same encoder: sky-view, aerial perspective, and the probe sky. Pass order supplies the barrier, so the LUTs are valid in the same frame and no fallback is drawn.
- The body roster (`atmosphereRosterPlanner.ts`) decides which bodies encode, so only bodies that are shown are ever baked.

**Tests (fake device):**

- `no bake is encoded at create`;
- `the first encode for a body bakes that body only`;
- `a later encode does not bake it again`.

**Done when:**

- typecheck, lint and tests pass;
- the shots at `#focus=body-earth`, `#focus=body-jupiter` and `#focus=body-mars` match their before shots, which need a dash check;
- phone: the boot freeze is gone, measured as 3 interleaved cold boots of the main preview against the branch.

### Task 21: Renderers are data, drawing is functions

Owner rulings 2026-12-21: no class-like renderers (asks KCu7, 4NkB, 1iFV, t75m; gap 1 accepted). The signed-off shape is `.claude/desk/renderers-as-data.md`, the folder map is `.claude/desk/renderer-folder-structure.md`, the rule is `.claude/rules/renderers.md`, and uniform layouts are `.claude/desk/uniform-layouts-as-data.md`. Done: phase 1 commit `31730cd8f` (named ready records, executor, `LegacyRenderer` adapter in `ready.ts`).

**Contract (gap 1: a definition is data, one constructor, nothing can drift):**

```ts
export function rendererDef<const S extends SpecRecord, const R extends ResourceSpecRecord>(
  def: Exact<{ label: string; specs: S; resources: R }>,
): RendererDef<S, R>;
type ResourceSpec = UniformBufferSpec | StorageBufferSpec | VertexBufferSpec | MeshBuffersSpec | SamplerSpec | MapLayersSpec | TextureSpec;
type Materialized<R> = { readonly [K in keyof R]: GpuOf<R[K]> };
declare const renderer: unique symbol;
type Renderer<D extends RendererDef> = {
  readonly label: string; readonly device: GPUDevice;
  readonly specs: D['specs']; readonly resources: Materialized<D['resources']>;
  readonly [renderer]: D;
};
export function createRenderer<D extends RendererDef>(device: GPUDevice, def: D): Renderer<D>;
type Ready<D extends RendererDef> = Renderer<D> & { readonly pipelines: PipelinesOf<D['specs']> }; // only the executor makes one
type DrawFn<D, A extends unknown[]> = (pass: GPURenderPassEncoder, r: Ready<D>, ...args: A) => void;
type DispatchFn<D, A extends unknown[]> = (pass: GPUComputePassEncoder, r: Ready<D>, ...args: A) => void;
type JobFn<D, A extends unknown[], T> = (r: Renderer<D>, ...args: A) => Promise<T>;
```

A resource that a function swaps (a committed map, a resized LUT) is a `MapLayersSpec` / `TextureSpec` whose materialised value holds the current object; only its named setter changes it.

**Waves (parallel inside a wave; every agent in its own isolation worktree, merged by the controller):**

| wave | agent | scope | status |
| --- | --- | --- | --- |
| 1 | core | the contract above, the resource materialisers, `sampler(device, SPEC)` cache, `drawMesh`, `drawFullscreen`, `bodyMapBindGroup`; earth converted as the proof; rule + desk sheet updated to the final names | done (`4045937d4`) |
| 1 | hasMap | `earthPass`, `texturedBodiesPass`, `bodySceneBodyPartition` read residency from the asset slot, not the renderer | done (`da446bfb5`) |
| 1 | conventions | `noInlineTypes` at any depth + the 5 moves; `concernFolderShape` learns `draw/ dispatch/ jobs/ pipelines/ layouts/` | done (`9c59765a3`, ratchet `ce693d3d4` with 52 allowlisted) |
| 1 | uniform core | Task 21 uniform part 1 (`?static` `structs`, `writeUniforms`, instance writer, perf gate) | done (`ecac258db`) |
| 2 | A1 | fullscreen family on `drawFullscreen` (additiveUpsample, starAggregateUpsample, cubeFaceBlit, domeResample, letterbox, occlusionMask, compositor/bloom where they fit) | done (`97f4ba462`, `29c114598`) |
| 2 | A2 | the rest of `services/gpu/renderers` (labels, label3D, bodyPick, orbitTrail, sampledTrails, glints, meshBody, volumeField, …), core passes, dev overlays | done (`d380664d4`, `f9f962fe0`, `6c944cf4f`, `d46c0bc78`, `d92ff6a8c`, `5e4fd40a8`, `8fc208e6b`, `809ad800a`); grow-on-demand fixes `0ee52506d`, `7328fcef2`, `6ba54dc1d`, `c68e238ce` |
| 2 | B1 | body: texturedBody, clouds, rings, terrainPick, lightTime, probe/mesh bodies, planets | done (`d25e667dd`, `128236749`) |
| 2 | B2 | atmosphere family + aerial perspective as ONE renderer (facets out), then Task 20b as its own commit | done (`e950e16b5`, `47ffb2f3d`) |
| 2 | C1 | milkyWay, starCatalog | done (`e1e55264c`, `e7ca40d51`, `f7ec835d6`, `d4ee6f057`, `2e6c27136`) |
| 2 | C2 | galaxyCatalog, flow, asteroids, satellites, tools (galaxy-renderer, flow-workbench, scene-workbench) | done (`c63687baf`, `54d7fc7f3`, `bc9ec4ffb`, `b416dff87`, `4d4b59352`, `9ecf1346a`, `f860b0e44`) |
| 2 | D | constellations, cosmicWeb*, stellarStreams, structure, zoneOfAvoidance, blackHoles, localBubble, cosmicHorizon | done (`28160250d`, `90cfcdaf3`, `111b7636f`, `d7ba452ee`, `5c0f07ab4`, `0d4d9dafe`, `cff962740`) |
| 3 | cleanup | adapter, `LegacyRenderer`, `pipelineSpecs`, `rendererFacet` deleted; purity ratchet with an empty allowlist; folder-signature convention test (`draw/` → `DrawFn`, `dispatch/` → `DispatchFn`, `jobs/` → `JobFn`); ESLint bans `createBuffer` / `createSampler` / `createTexture` / `pipeline()` outside the materialisers; one-symbol ratchet over the new folders; resource-kind consolidation (`.claude/desk/resource-kinds.md`, pending owner ruling) | done: kinds consolidated (`dc4519101`…`5dbfd2340`), field as data + adapter deleted, allowlist empty (`d35ed8b1c`); `registry`/`state` removal in 3f |
| 3 | docs | ADR 0018, spec, `RENDERER.md`, rule file tree; absorbed backlog items deleted | ADR 0018, `RENDERER.md`, `.claude/rules/renderers.md` and the `CLAUDE.md` pointer done on `pdata-w3b`; spec and backlog items left |
| 3 | G1 | bind-group layouts generated from the shader: `?static` `bindings`, `bindGroupLayoutOf`, `bindGroup(device, LAYOUT, { varName: resource })`; pilots blackHoleLensing, earth, compositor, flow compute | done on `pdata-bindings` |
| 3 | G2 | convert every remaining hand-written bind-group layout and positional `cachedBindGroup` call; delete the G1 parity test (`bindGroupLayoutOf.test.ts` "equals the hand-written layout") and the positional entry point once nothing calls it. Vertex layouts are generated too: `vertexLayoutOf(shader, entry, { stepMode })` reads the `@location` parameters and gives the `GPUVertexBufferLayout` plus a typed `writeVertices(device, buffer, LAYOUT, { position, color, brightness }, count)` (one staging per layout); every hand-written `*VertexLayout.ts`, its stride constant and the WGSL comment copies go. Instance records are values: rows hand arrays of named fields, the draw packs them through the generated layout, so `staging` arrays in rows, `scratchFloats`/`scratchPool`, `Uint32Array` views and `*_INSTANCE_FLOATS` offsets go (`blackHoleMarkerPass`, `bodyGlintsPass`, `glintsPassOver`, `drawBodyGlints`, `drawBodyPickPoints`, and every other row packing floats by hand) | after the wave-2 merges |
| 3 | 3d field | Milky Way field as data (`.claude/desk/milky-way-field-as-data.md`), `readbackBuffer`, `releaseKeyed`; galaxy-renderer WESL root = app shaders | done (merged `3c7a551f6`) |
| 3 | 3e constants | `.constants.ts` for the `data/` files this PR touched; `render/uniforms/`, `render/samplers/`, `render/textures/` role folders | done on `pdata-constants`; replayed from `.superpowers/sdd/pipelines-as-data/constants-moves.txt` right after 3f merges, before 3i and G2 start |
| 3 | 3f kinds + comments | delete `registry`/`state` (atmosphere per-body `keyed`, meshBody, volumeField, survey); module-level state out of renderer code + guard; `*Renderer.ts` holds only its factory + guard; every `createBindGroup` → `cachedBindGroup` + ESLint ban; comment rules in `comments.md` (examples `.claude/desk/comment-examples.md`) and the Def/helper/RendererDef doc sweep; drop "once per frame" notes | running (`pdata-rk2`) |
| 3 | 3g WGSL | one definition per WGSL struct + `weslStructDefinedOnce` guard | done (merged) |
| 3 | 3i declarations | resources take fixed initial contents (`textureSpec {data}`, `uniformBuffer {initial}`, atlas data) written by `createRenderer`; guard: a factory body is exactly `return createRenderer(...)`; ESLint bans `queue.write*` in `*Renderer.ts` and layer `create.ts`. In the same pass: `specs` → `pipelines`; `defineContentPass`/`defineContentCompute` → `passDef`/`computeDef`; labels derived as `<renderer>.<key>` (camelCase renderer labels, constructors drop `label`); `meshBuffers` take named arrays; `bufferSlot` deleted, role kinds take `{ resizable: true }`; the kind is how the shader binds the buffer and other uses are named flags (`indirect`, `vertex`, `copySource`), no raw `GPUBufferUsage` in a renderer; `createStarCutState`'s hand-built buffers become resources; rows hold no GPU calls: `asteroidKeplerCompute` → `present/asteroidKeplerFrame` (values) + `encode/encodeAsteroidKepler` (clear, pass, dispatch), `encodeBloom` checked; ESLint bans `beginComputePass`/`beginRenderPass`/`clearBuffer`/`setPipeline`/`setBindGroup`/`dispatchWorkgroups`/`draw*`/`write*`/`copy*` member calls in `passes/` and `computes/` | after 3f; parallel with G2 |
| 3 | 3k last data | the star-catalog `registry` goes (GPU half `keyed`, CPU ledger in the Layer runtime, `createStarCutState` buffers declared); entry-scoped `bindGroupLayoutOf(shader, group, { entry })` replaces the last hand layouts and positional `cachedBindGroup` becomes internal; every remaining hand instance packer passes values through generated layouts; factories may hold leading pure `const`s | after 3i + G2; four parallel agents |
| 3 | 3j doc placement | a `refactor` subcommand moves a file-header doc comment onto the declaration it describes; run over every file this PR touches; ratchet test for new files | tool built (`pdata-docmove`); merged and run after G2 + 3i |
| 4 | audit | deletion-audit over renderer tests; perf:cpu like for like (main server vs branch server, local-group pose included); one dash check per pose; phone ×3 vs main preview; opus review; `/feature-done` | after wave 3 |

**Per wave-2 area, one pass over each file (no second sweep later):** convert every renderer to `rendererDef` + `createRenderer`, methods → one-file `draw/` `dispatch/` `jobs/` functions, passes to named records; split its `*Pipelines.ts` into `render/pipelines/` (one spec per file, named options) and `render/layouts/`, tables and formats to `data/` (was phase 3b); replace its `pack*Uniforms` / `pack*Params` / hand-packed instance writers with `writeUniforms` / the instance writer and delete their parity tests (was uniform part 2). No `let` in a factory, no app-fact mirrors, types in `@types/`. Shared allowlists and ESLint config are wave 3's; an area reports rows instead of editing them.

**Gate per commit:** typecheck, eslint + prettier on touched files, the area's tests; full suite before the area's last commit. Per wave: the controller merges, runs the full suite, pushes, CI green. After wave 2: shots `''`, `#focus=body-earth`, `body-saturn`, `body-mars`, `body-jupiter`, the Milky Way and a galaxy-catalog pose match their before shots (dash checks); picking clean.

## Definition of Done

- [x] `packages/shared/src/services/gpu/pipelines/` exists with `renderPipeline`, `computePipeline`,
      `bindGroupLayout` and `bindGroupLayoutSpec`. It is the only creator of pipelines, modules and
      layouts (the ESLint rule passes).
- [x] No `fadeBgl` / `sourceBgl` / `focusBgl` field and no `*UniformsBgl` type remains.
- [x] Every pipeline site has a `<renderer>Pipelines.ts` sibling, dev tools included (Task 18).
- [x] ~~`tests/helpers/gpu/fakeGpuDevice.ts` enforces layout compatibility.~~ Superseded (owner, 2026-12-21): layouts are generated from the WGSL (`bindGroupLayoutOf`, `vertexLayoutOf`), so a mismatch cannot be written; the test-side checker was deleted. The fake device holds and fails compiles (`compiles.hold/release/fail`). The four compatibility tests
      pass, and no test hand-mocks `createRenderPipeline`.
- [x] Phone boot, cold, median of 3 (Brave, OnePlus, vs main's preview): textures from 1.46 s, ready 5.48 s (main 7.74 s); longest frame gap 1.51 s against the 500 ms target (main 3.73 s), accepted by the owner 2026-12-21, the rest is a backlog item. the longest frame gap is under 500 ms, Earth textures are
      requested before 2.5 s, and `__skymap.ready` is ≤ 8.02 s.
- [x] Desktop smoke check (owner, 2026-12-21): boot, HDR on/off/rapid toggle, the default-pose shot unchanged, and no
      `uncapturederror` in the console.
- [x] The async-pipelines spec and plan are in `*/completed/`, marked superseded from PR B on.
- [x] No `'auto'` layout and no `getBindGroupLayout` remain; `PipelineLayoutSpec` has no `'auto'`. `bufferEntry` was later deleted: bind groups bind by WGSL name (`bindGroup`).
- [x] `?static` imports are `ShaderSource`s; no hand-written `ShaderSource` consts remain.
- [x] ~~The fake device rejects layout/WGSL mismatches.~~ Superseded with the layout item above.
- [x] Deferred: device-loss recovery (backlog). Typed bind groups and samplers as specs shipped here (`bindGroup` by name, `samplerSpec`); capability-selected specs is a backlog item.
