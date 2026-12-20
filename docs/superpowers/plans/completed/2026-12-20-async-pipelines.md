# Async pipeline compilation at boot — plan

> **Superseded from PR B on.** PR A (async seams) shipped as #1228. The factory conversion is replaced by
> [pipelines as data](../../specs/2026-12-20-pipelines-as-data-design.md) and its plan.

Spec: [`../specs/2026-12-20-async-pipelines-design.md`](../specs/2026-12-20-async-pipelines-design.md).
Two PRs. **PR A (prep)** is Tasks 1–2: the async seams, with no behaviour change. **PR B (feature)** is
Tasks 3–8, branched from PR A.

## PR A: prep

### Task 1: Async seams for handle rows and Layers

**Files:**

- types: `src/@types/engine/handles/GpuHandleRow.d.ts`, `src/@types/engine/layer/Layer.d.ts`;
- walkers and phases: `src/services/engine/gpuHandles/constructGpuHandles.ts`,
  `src/services/engine/phases/initGpu.ts`, `src/services/engine/phases/wireInput.ts`,
  `src/services/engine/layer/instantiateLayer.ts`, `src/services/engine/phases/createLayers.ts`;
- implementations: `src/services/engine/gpuHandles/gpuHandleRegistry.ts`, and every
  `src/layers/*/create.ts` (20 files);
- tests: those that call `instantiateLayer`, a row's `construct` or a Layer's `create` directly.

**Contract:**

```ts
// GpuHandleRow.d.ts:13
readonly construct: (state: EngineState, deps: GpuHandleConstructDeps) => Promise<NonNullable<EngineGpuHandles[K]>>;
// Layer.d.ts:76
create(deps: LayerCoreDeps<Facts>): Promise<Runtime>;
// constructGpuHandles / instantiateLayer
export async function constructGpuHandles(rows, state, deps): Promise<void>;
export async function instantiateLayer(layer, deps): Promise<LayerInstance>;
```

- **Handle walker:** `constructGpuHandles` awaits `Promise.all` over the rows, then writes each result
  onto `state.gpu` in row order. Rewrite its doc comment: rows no longer read each other.
- **Layer walker:** `createLayers.ts:96` maps to promises and awaits `Promise.all`. The order of
  `state.layers` stays the composition order. Sagas still start before `create`.
- **Implementations:** each row's `construct` and each Layer's `create` becomes `async` around its
  unchanged synchronous body. Callers in `initGpu.ts:95` and `wireInput.ts:61` await.
- **`buildSwapRenderers`:** awaits its rows, with no reordering in this task. Its call site may
  fire-and-forget, as Task 2 rewrites it.
- **No new test.** It is a signature sweep; existing boot and layer tests must stay green once they
  await.

### Task 2: Swap-format rebuild builds before it swaps

`review: yes`: a concurrency window in the reconcile path.

**Files:** `src/services/engine/phases/applySwapFormat.ts`,
`src/services/engine/phases/buildSwapRenderers.ts`, and the matching `tests/services/engine/phases/` test
files (create them if missing).

**Contract:**

```ts
export function applySwapFormat(state: EngineState, desired: GPUTextureFormat): void; // unchanged, fire-and-forget inside
export async function buildSwapRenderers(state: EngineState, format: GPUTextureFormat): Promise<SwapRendererSet>;
```

- Build every `rebuildOnSwapFormat` row for `desired` while the old set keeps drawing.
- Then, in one synchronous step:
  1. If a newer `applySwapFormat` call has started, destroy the new set and return. Track the newest
     requested format in one engine-state field (no module global). The swap compares against it.
  2. Otherwise run `context.configure`, `renderTargets.setSwapFormat`, assign the new rows onto
     `state.gpu`, destroy the old rows, then `requestRender`.
- The guards at `applySwapFormat.ts:18-19` stay. The no-op check at `:23` compares against that newest
  requested format, not the live one, so a repeat dispatch during a build does not start a second one.
- `SwapRendererSet` is the row values keyed by `GpuHandleKey`. Put the type in
  `src/@types/engine/handles/`.

**Tests**, each able to fail on a real bug:

- `applySwapFormat keeps the old renderers until the new set is built`: the old set is not destroyed
  and the context not reconfigured before the build promise resolves.
- `applySwapFormat drops a build overtaken by a newer format`: two calls, the first build resolving last.
  Only the second set is swapped in, and the first is destroyed.

Open PR A. Measure `npm run phone -- boot --url https://skymap.rulkens.com` (baseline, already in the
spec) and record it in the ledger.

## PR B: feature

The rule for every factory task below:

- **Make it async:** a factory that calls `device.createRenderPipeline` / `createComputePipeline`
  becomes `async`, issues its pipelines together with
  `await Promise.all([device.createRenderPipelineAsync(d1), …])` and only then creates the bind groups
  that need them. `layout: 'auto'` stays.
- **Update the callers:** they await. A caller reached from a row's `construct` or a Layer's `create` is
  already async after Task 1.
- **Update the test mocks:** add `createRenderPipelineAsync` / `createComputePipelineAsync` resolving to
  the same objects the sync mock returned, and drop the sync mock where nothing uses it.
- **Draw-time sites stay sync and go on the Task 8 allowlist:** a site called during `draw`/`encode`
  (for example `compositor.ts:194`'s `entryFor`). If unsure, trace the caller; when it's genuinely
  ambiguous, leave it sync and list it in the reply.
- **No new tests:** it is a mechanical sweep. Existing tests must pass once they await.

### Task 3: Shared GPU renderers and passes

**Files:**

- `src/services/gpu/renderers/**` (21 sites);
- `src/services/gpu/passes/{additiveUpsample,bloomPyramid,pickDebugOverlay}.ts`;
- `src/services/gpu/octree/octreeCutGpu.ts`, `src/services/gpu/lib/prefilterCubeGgx.ts`;
- `src/services/engine/frame/pickProgram.ts` if it creates pipelines;
- their tests under `tests/services/gpu/`.

The row `construct`s in `gpuHandleRegistry.ts` then await their factories.
`src/services/gpu/lib/generateMipChain.ts` stays sync (allowlist): it runs on texture arrival, not at
boot.

### Task 4: Body layer

**Files:** `src/layers/body/**` (atmosphere 6, spheres 2, clouds, earth, rings, surfaceTiles,
terrainPick) and their tests.

### Task 5: Star catalog, galaxy catalog, galaxy generator

**Files:** `src/layers/starCatalog/**`, `src/layers/galaxyCatalog/**`,
`src/services/engine/galaxyGenerator/**`, and their tests.

### Task 6: Milky Way

**Files:** `src/layers/milkyWay/**` (field 28 sites: `createFieldPipelines.ts` and the `ismMap/*`
helpers; cloud; picking) and their tests. Trace whether the ism-map helpers run at construction or in a
later bake job. Convert both: a bake job is already async.

### Task 7: Remaining Layers

**Files:** `src/layers/{asteroids,blackHoles,constellations,cosmicHorizon,cosmicWebFilaments,flow,lightTime,localBubble,satellites,stellarStreams,structure,zoneOfAvoidance}/**`
and their tests. `structureMarkerRenderer.ts:265-338` may create pipelines lazily: async if it runs at
construction, allowlisted if it runs during draw.

### Task 8: Ratchet and docs

**Files:** `eslint.config.*`, `docs/RENDERER.md`.

- An ESLint `no-restricted-syntax` rule flags member calls named `createRenderPipeline` /
  `createComputePipeline` in `src/**` and `packages/shared/src/**`. The allowlist comes from Tasks 3–7
  (draw-time sites, `generateMipChain.ts`), one `// eslint-disable-next-line` with a one-line reason per
  site, or a file-level override. Use whichever the config already uses for similar bans.
- `docs/RENDERER.md` gets a landmine entry: sync pipeline creation compiles on the GPU process's main
  thread and froze Android boot for about 4 s; use the async creators; see this spec.
- `npm run phone -- boot --url <PR B preview URL>` on the phone. Record it in the ledger against the
  spec's success criteria.

## Definition of Done

- **Deliverables:**
  - `Layer.create` and `GpuHandleRow.construct` return Promises;
  - `applySwapFormat` builds before it swaps, with a stale-build guard and two tests;
  - every pipeline factory reached from boot uses `create*PipelineAsync`;
  - the ESLint ratchet with its allowlist;
  - the `docs/RENDERER.md` landmine.
- **Observable, on the phone:**
  - cold boot's longest gap between frames is under 500 ms;
  - Earth textures are requested before 2.5 s;
  - `__skymap.ready` is no later than 8.0 s.
- **Observable, on desktop:** the HDR toggle on and off switches the swap format with no WebGPU
  validation errors in the console, and labels, letterbox and selection ring still draw.
- **Deferred:**
  - lazy or ready-gated compilation;
  - explicit layouts in place of `'auto'`;
  - the compositor's draw-time cache;
  - `generateMipChain` memoisation;
  - device loss.
