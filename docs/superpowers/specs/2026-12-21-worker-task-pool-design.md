# Worker task pool

**Status:** approved by the owner, 2026-12-21.

## Problem

Slow pure CPU runs on the main thread, inside one frame. Measured 2026-12-21, OnePlus 7T, Brave, production build:

| what                                                                 | cost                         | where                                                      |
| -------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| Milky Way v2 field mixture model                                     | ~63 ms (phone)               | `createGalaxyFieldModel`, via `planField` / `syncField`    |
| ismMap stage CPU: `buildGalaxyIsmMapArmForcing` + `...FluidEvents`   | ~38 ms (phone)               | `dispatchIsmMapFluid.ts:50,54`, inside a GPU dispatch      |
| `buildSampledTrails`                                                 | 44-59 ms (Mac), 4-8x phone   | `sampledTrailsPass.draw` -> `memoSampledTrails` -> build   |
| `concatCubeSphereFaces(48)`                                          | ~3-5 ms (Mac), ~25-45 phone  | `earthRenderer.ts:22`, at renderer creation                |
| `buildSchwarzschildDeflectionLut(512)`                               | ~3-5 ms (Mac), ~25-45 phone  | `blackHoleLensingRenderer.ts:39`, at renderer creation     |

- Phone boot froze 1.4 s: the ISM fluid rebuild (GPU) plus ~140 ms of the JS above in one frame.
- PR #1237 (visibility gate) defers the field until the disk is visible. This feature removes the CPU part from the main thread.
- The ISM fluid GPU cost is a separate later piece.
- Each existing worker today has its own bespoke plumbing (`runDisposableWorker`, `BuildRunner`, `?worker` imports, an injected `DecodeWorker`). Every new offload would add more.

## Goals

- One generic pool: moving a pure function to a worker is one `*.task.ts` file plus one `TASKS` row.
- Constant data (Earth mesh, deflection LUT) and the field model become asset rows, so they get demand, queue priority, `gates` fade-in, retry and release for free.
- The main thread keeps no CPU model build, trail tessellation or mesh generation.
- Existing one-shot workers migrate; `runDisposableWorker` is deleted.

## Non-goals

- The label director (`runLabelDirector`, per-frame, camera-bound): profile it separately.
- ISM fluid GPU cost.
- The satellite SGP4 worker (persistent, stateful protocol) and the mcpm-workbench catalog transport: left alone.
- Cancellation of a running task. A superseded result is dropped, not interrupted.

## Rulings (owner, binding)

1. **A generic pool.** ONE module worker `new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' })`. Registry `TASKS` of lazy `() => import('.../x.task')` rows. Each task is a pure function on structured-cloneable data. `runTask(name, ...args): Promise<Result>` is typed from the module. Typed arrays in results are transferred automatically. Small persistent pool, `min(2, hardwareConcurrency - 1)`, FIFO queue. Under Node (vitest) `runTask` runs the function inline; no test hooks. A convention test keeps `*.task.ts` pure (no DOM/GPU imports; Plain in/out types).
2. **Constant data are asset rows.** Earth cube-sphere mesh and Schwarzschild LUT: slot `fetch` is `runTask(...)`, like the asteroid catalog (`asteroidsSlot.ts:37`). Renderers take their mesh/LUT on commit (like textures), not at creation.
3. **The Milky Way field model is an asset row, and the Layer asset contract grows.** `req` can read settings (see Design). Demand = `milkyWayDisk` visibility; this subsumes #1237's planner gate, which is then removed. `gates` keeps the disk at fade 0 until the model commits.
4. **Field model: ONE task, the worker keeps the node graph.** A tuning change recomputes only nodes whose inputs moved. Inputs arrive as clones, so the worker reuses its previous sub-object when the new one is deep-equal (see Design). Only changed node outputs return, against a base sequence number. The output joins arm forcing + fluid events, so `dispatchIsmMapFluid` stops building CPU data.
5. **Sampled trails are an asset row too (decided).** `createAsyncDerived` is dropped: assets are the one async seam. Tracks load as asset data; the trails are built by a task from the tracks. `memoSampledTrails`'s module memo is deleted.
6. **Packaging.**
   - PR 1: the pool, the registry, the convention test, the two one-shot worker bakes migrated, `runDisposableWorker` deleted, and the grown `req`.
   - Then feature PRs: (a) Earth mesh + LUT, (b) sampled trails, (c) field model.

## Design

### The task module

```ts
// src/services/worker/@types/Plain.d.ts
export type Plain =
  | string | number | boolean | null | undefined | bigint
  | ArrayBufferView | ArrayBuffer
  | readonly Plain[]
  | { readonly [k: string]: Plain };

// a *.task.ts: one default-free named export, pure, no DOM/GPU imports
export function earthMesh(resolution: number): EarthMesh;  // typed arrays in the result
```

```ts
// src/services/worker/taskRegistry.ts
export const TASKS = {
  earthMesh: () => import('../../layers/body/earth/tasks/earthMesh.task'),
  deflectionLut: () => import('.../deflectionLut.task'),
  sampledTrails: () => import('.../sampledTrails.task'),
  fieldModel: () => import('.../fieldModel.task'),
} as const satisfies Record<string, () => Promise<Record<string, TaskFn>>>;
// Each module's single export is the task function (key === export name).

// src/services/worker/runTask.ts
export type TaskName = keyof typeof TASKS;
export function runTask<N extends TaskName>(
  name: N,
  ...args: Parameters<TaskFnOf<N>>
): Promise<Awaited<ReturnType<TaskFnOf<N>>>>;
```

- `TaskFnOf<N>` is the module's single export, resolved from the `import()` type.
- Return type must extend `Plain`; the compiler refuses a task returning a function or class instance.
- Worker protocol: `{ id, name, args }` in, `{ id, ok, value | error }` out. `transfer` = every `ArrayBuffer` found by a shallow walk of the result (typed-array `.buffer`s, own enumerable props, arrays). Args are cloned, not transferred (callers keep their data).
- The worker holds no state except the loaded module cache; a stateful task (field model) keeps its state in its own module scope. Tasks route to the pool FIFO; a stateful task must run on ONE worker (see below).
- Rejection: a task throw becomes a rejected promise carrying the message; the asset slot's retry applies.
- Inline under Node: `typeof Worker === 'undefined'` -> `await TASKS[name]()` then call. Same code path in tests, no injection.

### Stateful tasks pin to one worker

- The field model task keeps its node graph in module scope, so every call must land on the same worker.
- `runTask` stays stateless-by-default. A task row may declare `pin: true`; a pinned task always uses worker 0.
- This is the only pool knob. It earns its place because ruling 4 requires it.

### The pool

- Lazy: no worker is spawned until the first `runTask`. Workers persist for the page life.
- Spawn count `min(2, max(1, hardwareConcurrency - 1))`.
- FIFO queue per pool; a pinned task queues behind worker 0's current job.
- The pool replaces: `runDisposableWorker`, `BuildRunner`, `bakePointBufferInWorker`'s `?worker` import, `asteroidsSlot`'s `DecodeWorker` injection. Their worker bodies become `*.task.ts` files.

### Grown `AssetWiringRow.req`

Today `req: (tier: Tier) => R` (`AssetWiringRow.d.ts`), called at `reevaluateDemand.ts:49,74,76`.

```ts
// before
req: (tier: Tier) => R;
// after
export type AssetReqCtx = { readonly tier: Tier; readonly settings: Settings };
req: (ctx: AssetReqCtx) => R;
```

- `reevaluateDemand` already holds `state.tier` and `state.settings` (`buildDemandCtx` carries `settings`). It builds one `AssetReqCtx` per row call.
- Every existing row's `req: () => undefined` stays valid (fewer params). Rows reading the tier change `(tier) =>` to `({ tier }) =>`: one mechanical sweep, with `npm run refactor` where it applies.
- The drift edge already reloads in place when the request changes; latest wins via the slot's generation counter. No loop change beyond the call shape.
- Requests stay flat (`sameRequest.ts`: shallow `Object.is` per value; `assetWiringRequestShape.test.ts`). The field row's request is `{ tuning }` where `tuning` is the store-owned `FieldHostTuning` object. Identity is stable: `milkyWayFieldHostTuningFor` builds `withDust` / `withoutDust` once, so a dust toggle flips between two stable objects and nothing else allocates.
- Not allowed: a request carrying a fresh object per call (reload storm every frame). The shape test keeps this.

### Asset rows for the constant data

```ts
// Earth: slot value is the mesh; the renderer takes it on commit
fetch: () => runTask('earthMesh', EARTH_CUBESPHERE_FACE_RESOLUTION)
commit: (mesh) => earthRenderer.setMesh(mesh)
// LUT likewise: runTask('deflectionLut', 512), commit -> lensing renderer.setLut
```

- Demand: Earth mesh follows the Earth body's visibility; LUT follows black-hole lensing's shown key. `gates` fade the thing in once committed.
- Until commit the renderer draws nothing (opacity 0 means no draw).
- `meshBuffers` resources are sized at creation today; the plan's task reads `meshBuffers.ts` and picks grow-on-commit vs a fixed capacity from the face resolution (a constant, so capacity is known).

### Sampled trails

- Today: `loadSampledTracksSaga` fetches `sampledTrack.<id>.bin`, parses, writes the module `trajectoryRegistry` (`set` bumps `version`). `sampledTrailsPass.draw` runs `memoSampledTrails(version, ids)` -> `buildSampledTrails`, which reads the registry and `bodyPositionMpcAt` (also registry-backed).
- After: one asset row `sampledTracks`.
  - `fetch`: fetch + parse every track (as the saga does), then `runTask('sampledTrails', tracks, ids)`. Slot value = `trails` only.
  - The tracks reach `commit` through a handoff local to the row's factory (`let incoming`): `fetch` sets it, `commit` writes each track into the registry, clears it, hands `trails` to the renderer, requests a render (the saga's `requestRender`). The slot keeps its committed value (`AssetSlot.ts` `lastReady`), so the tracks must not be part of it: the registry is their one home. Safe because the request is constant, so only one load is ever in flight (a retry re-runs `fetch` before any commit).
  - Demand: the saga's trigger, engine ready; no release.
- `buildSampledTrails` takes tracks as data: `buildSampledTrails(tracks: readonly SampledTrack[], ids)`. `SampledTrack = { id, tDays: Float64Array, posKm: Float64Array, velKmS: Float32Array }`; `SampledTrail` is plain typed arrays.
- `bodyPositionMpcAt` gets a variant taking a track lookup (`(id) => SampledTrack | undefined`); the task builds a local lookup from `tracks`. Planet ephemerides are pure.
- `loadSampledTracksSaga` is deleted; its fetch/parse moves into the slot's `fetch`.
- `memoSampledTrails` and its module `let memo` are deleted; the pass reads the committed trails from the renderer.
- The registry's 7 other readers keep reading it synchronously, because they are per-frame pure functions with no state handle:
  - `deriveBodyStates`, `bodyRelativeState`, `bodyPositionMpcAt`, `bodyPresent`, `sampledBodies` (comment), `LayerGuides` (comment), `sampledTrailsPass`.
  - The registry stays as the commit target (the one writer is the slot's `commit`). `sampledTrailsPass` stops reading it.
  - Debt: the registry is still module state. Replacing it with state threaded to those readers is a separate refactor; offer it, do not fold it in.
- `version()` keeps its job: the body-snapshot memo keys on it.

### The field model data and the input protocol

Task: `fieldModel(input: FieldModelInput, base: number): FieldModelReply` on one pinned worker. The worker owns the 9 `createDerived` nodes of `createGalaxyFieldModel`:

- centralField, centralHii, extraFieldMixtures, extraHiiMixtures, dustHeaderLanes, dustBudget, digBudget (reads centralHii), fieldPack (reads centralField, extraFieldMixtures, dustBudget), hiiPack (reads centralHii, extraHiiMixtures, digBudget).
- Exposed (returned): centralField, dustHeaderLanes, dustBudget, digBudget, fieldPack, hiiPack. The rest are worker-private.

```ts
// main -> worker: the FULL tuning-derived input, cloned every call. No tokens.
export type FieldModelInput = GalaxyFieldMixtureInput;

// worker -> main
export type FieldModelReply = {
  readonly seq: number;                         // this reply's number, monotonic per worker
  readonly changed: Partial<FieldModelOutputs>; // delta, or every output on a base mismatch
};
// main passes `base`: the seq of the model it currently holds, or -1 for none.
```

- Input: main sends the whole input each call. A hot tuning is small; the cost is one structured clone.
- Worker keeps its previous input per sub-object (geometry, disc, arms, extras, ...). A new sub-object deep-equal to the previous one is replaced by the previous object, so the nodes' `createDerived` `Object.is` keys work unchanged. A moved sub-object invalidates only the nodes keyed on it.
- Output delta: the worker returns only nodes recomputed since its last reply when `base` equals its last reply's `seq`; otherwise every output.
- Merge on main: `model = { ...prev, ...reply.changed }`; keep `reply.seq` as the next call's `base`. Unchanged outputs keep identity, so `runFieldStages` keys (`Object.is` over node outputs) stay quiet.
- Stale results: the slot's generation counter drops a superseded result before commit. Main then does not hold that reply's `seq`, so its next `base` is the older seq, which mismatches the worker's last reply, and the worker returns everything. No reset logic.
- Arm forcing and fluid events are folded in as two more nodes keyed on the model + the ismMap grid. Their output replaces the CPU build inside `dispatchIsmMapFluid` (`:50,54`), which reads them from the model value.
- Slot value: `GalaxyFieldModel` as plain data (`{ centralField, dustHeaderLanes, dustBudget, digBudget, fieldPack, hiiPack, armForcing, fluidEvents }`), not `Derived` handles.
- `FieldState.model` (`FieldState.d.ts:15`) becomes the committed plain value. The 33 readers (`model.<node>.get(input)`, 6 files: `galaxyFieldStages.constants.ts`, `buildDigDispatchInput.ts`, `buildDustDispatchInput.ts`, `createFieldProbe.ts`, `encodeField.ts`, `planField.ts`) become property reads. `planField` throws on null input today (line 16); with the model absent the field draws nothing (disk gated at fade 0).
- The tool app (`tools/galaxy-renderer/src/engine/createGalaxyEngine.ts`) uses `syncField` / `planField` / `encodeField` / `ismCopy`. Decision: it awaits `runTask('fieldModel', ...)` and feeds `FieldState.model`. In a browser that goes through the worker pool (only Node runs inline). It keeps working; its knob changes recompute through the same deep-equal reuse.

### The asset row for the field model

```ts
// req reads the store-owned tuning; flat
req: ({ settings }) => ({ tuning: fieldTuningFor(settings.milkyWay.field.dust) })
demand: { shown: 'milkyWayDisk' /* visibility address, no band */ }
gates: 'milkyWayDisk'   // fade 0 until the model commits
fetch: (req) => runModelTask(req.tuning)   // sends the input with `base`, merges the reply
```

- The request carries no tier: checked, `buildGalaxyIsmMapArmForcing` and `buildGalaxyIsmMapFluidEvents` take `(geometry, tuning[, seed])`, the fluid knobs live in `tuning.ismMapFluid`, and the grid comes from the geometry (`ismMapGridRadiusOrDefault`). Nothing in `src/layers/milkyWay/field` reads a quality tier. If a later change adds one, the request becomes `{ tuning, tier }`.
- The exact `AssetDemand` and `gates` shapes are checked against `AssetDemand.d.ts` and `VisibilityAddress` in the plan.
- A dust toggle changes `req.tuning` identity -> drift edge -> reload in place; the old model keeps drawing until the new one commits.

## Ground preparation

Produced by `refactor-ground`. Checkpoint verdicts:

| touchpoint                                             | verdict  | joint                                                                    |
| ------------------------------------------------------ | -------- | ------------------------------------------------------------------------ |
| `runDisposableWorker`, `BuildRunner`, `DecodeWorker`   | contract | prep 1: the pool + `*.task.ts`; migrate both bakes; delete the helper    |
| `AssetWiringRow.req(tier)`                             | contract | prep 2: `req(ctx)` with tier + settings (the one async seam is assets)   |
| `buildSampledTrails` + `bodyPositionMpcAt`             | contract | prep 3: take tracks as data; no registry read inside the task            |
| `GalaxyFieldModel` as `Derived` handles                | contract | prep 4: one plain-data value, forcing + events folded in                 |
| new offload (any pure function)                        | growth   | one `*.task.ts` + one `TASKS` row; a slot `fetch` calls `runTask`        |
| new constant mesh / table                              | growth   | an asset row whose `fetch` is `runTask`                                  |

- Prep 1-2 land in PR 1. Prep 3 lands with feature PR (b). Prep 4 lands with feature PR (c), as its own first commit.
- Each prep is its own commit, before the feature commit.

## Testing

Per `docs/superpowers/conventions/testing.md`: only what can fail on a real bug the compiler and suite miss.

- **Stale results dropped.** A `req` change mid-flight: the first task's result never commits (slot generation). Covered at the slot with a stub `runTask`.
- **Inline-vs-worker parity** for ONE task (`earthMesh`): the Node inline path and the real worker give identical bytes. A browser-run or Playwright check, because vitest cannot spawn the module worker. If that is too heavy, the production-build proof in plan Task 1 is the parity evidence.
- **Convention test:** every `*.task.ts` imports nothing from DOM/GPU/React/store modules, and its exports use `Plain`-assignable types. Fails on a real violation (a task importing `document`).
- **Input protocol:** an unchanged tuning returns an empty delta; moving only `arms` recomputes the arms-keyed nodes and no others (counter in a stub graph); the merge keeps identity for unchanged outputs; a `base` mismatch returns every output.
- **Field parity:** the existing model tests (`galaxyFieldStages.constants.test.ts`, `galaxyFieldTierInvariance.test.ts`, `galaxyFieldFluxLedger.test.ts`, `syncField.test.ts`, `frame.test.ts`) keep passing through the inline path.
- No new test for: the `req` signature sweep, `TASKS` rows, deleting `runDisposableWorker` (its test goes with it).

## Measurement

Phone A-B per feature PR, like for like against a main build, never prod:

- `npm run phone -- serve --build --port <n>` for the branch and for main.
- `npm run phone -- boot` on each; compare longest frame gap and `__skymap.ready`, 3 runs each, ms + fps.
- Deep links: `#focus=milkyWay` (field), `#focus=body-earth` (Earth), a black-hole link for the LUT, a sampled-trail group (Voyager) for trails.
- Close phone tabs after each run (`phone -- close`).
- PR 2 (Earth) also measures time-to-Earth at boot: first Earth frame, main vs branch, 3 runs. Earth draws at boot and now waits on a worker round trip, so a clear regression is a finding that halts the PR.
- Expected: the ~140 ms frame disappears from the main thread; the worker adds latency before first draw (the fade-in waits on commit). If a worker round trip delays a visible thing more than the freeze cost, that is a finding.

## Risks

- **Module worker + dynamic `import()` is unproven here.** No module worker uses lazy imports yet; Vite has no `worker:` option. Plan Task 1 proves it builds and runs in the production build (`worker.format: 'es'`) before anything migrates.
- **Structured clone cost.** Tuning inputs and the field outputs are cloned. Outputs send only changed nodes; the input is resent whole. If the clone cost shows in the A-B, move `fieldPack.packed` to transfer (already automatic for typed arrays).
- **Pinned worker and FIFO.** A long field-model task blocks small tasks queued behind it on worker 0. Pool of 2 mitigates (unpinned tasks use worker 1 first); with 1 core everything serialises.
- **Late first draw.** Earth/LUT/disk appear after the worker commits, not at creation. The gate fades them in; a deep link straight to Earth waits one task (~ms).
- **Dropped result:** the next call's `base` mismatches and the worker replies in full; the base-mismatch test covers it.
- **Registry stays module state** (sampled trails): named debt, not worsened.
- **Contract growth** (`req` signature) was consented by the owner for this feature only.
