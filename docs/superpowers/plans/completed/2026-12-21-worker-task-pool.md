# Worker task pool — plan

Spec: [`specs/completed/2026-12-21-worker-task-pool-design.md`](../../specs/completed/2026-12-21-worker-task-pool-design.md).
Four PRs, each from the one before's merge: **PR 1** pool + grown `req` (Tasks 1-5), **PR 2** Earth mesh + LUT (Tasks 6-7),
**PR 3** sampled trails (Tasks 8-10), **PR 4** field model (Tasks 11-14). Backlog removals are in the PR that picks the item up.

## PR 1: the pool and the grown `req`

### Task 1: Prove a module worker with lazy `import()` in the production build

`review: yes`: build and runtime tooling.

**Files:** `src/services/taskPool/taskWorker.ts` (create), `src/services/taskPool/taskRegistry.ts` (create, one throwaway-free row `ping`), `src/services/taskPool/pingTask.task.ts` (create), `vite.config.ts` (modify if needed).

- Set `worker.format: 'es'` if the build refuses the module worker or code-splitting.
- Spawn `new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' })` from a temporary dev hook; call `ping` through a lazy `() => import('./pingTask.task')`.
- Verify: `npm run build`, serve the build, the worker loads the chunk and answers. Also on the phone (`npm run phone -- serve --build --port <n>`): Brave runs it.
- Keep `ping` only if a later task needs it as the pool's smoke row; otherwise delete it in Task 2.
- **No unit test.** The evidence is the production build running on desktop and phone; record the result in the PR body.

### Task 2: `runTask`, the pool, `Plain`

**Files:** `src/services/taskPool/runTask.ts`, `src/services/taskPool/taskPool.ts`, `src/services/taskPool/taskWorker.ts`, `src/services/taskPool/taskRegistry.ts`, `src/services/taskPool/@types/Plain.d.ts`, `src/services/taskPool/@types/TaskFn.d.ts`, `src/services/taskPool/transferablesOf.ts` (all create), `tests/services/taskPool/` (create).

**Contract:**

```ts
export type TaskName = keyof typeof TASKS;
export function runTask<N extends TaskName>(
  name: N,
  ...args: Parameters<TaskFnOf<N>>
): Promise<Awaited<ReturnType<TaskFnOf<N>>>>;
export function transferablesOf(value: Plain): Transferable[]; // shallow walk: typed-array buffers
// worker protocol
type TaskRequest = { id: number; name: TaskName; args: Plain[] };
type TaskReply = { id: number; ok: true; value: Plain } | { id: number; ok: false; error: string };
```

- Pool: lazy spawn, `min(2, max(1, hardwareConcurrency - 1))` workers, persistent, FIFO queue, one in-flight task per worker.
- A row in `TASKS` may be pinned (always worker 0); pinning is a field on the row, read by the pool.
- Under Node (`typeof Worker === 'undefined'`): `await TASKS[name]()` then call the function inline.
- Tests (can fail on a real bug):
  - `runTask resolves in call order through a one-worker FIFO` (stub worker).
  - `a task throw rejects with its message`.
  - `transferablesOf lists each typed-array buffer once, including shared views of one buffer`.
- No test for the `Plain` type (compiler-checked).

### Task 3: Convention test for `*.task.ts`

**Files:** `tests/conventions/taskFilePurity.test.ts` (create).

- Fails when any `src/**/*.task.ts` imports a DOM/GPU/React/store module or references `document` / `window` / `GPUDevice`. Model it on `serviceFilePurity.test.ts`.
- Test name: `no *.task.ts imports a DOM, GPU, React or store module`.
- Negative case: a fixture string with an offending import is flagged (so the test cannot pass vacuously).

### Task 4: Migrate the two one-shot bakes; delete `runDisposableWorker`

**Files:**
- point bake: `src/layers/galaxyCatalog/pointSprites/utils/bakePointBufferInWorker.ts`, `src/layers/galaxyCatalog/pointSprites/@types/BuildRunner.d.ts`, `src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog.ts`, `src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer.worker.ts` (becomes `.task.ts`), `tests/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog.test.ts`;
- asteroid decode: `src/layers/asteroids/catalog/load/asteroidsSlot.ts`, `src/layers/asteroids/catalog/load/parseAsteroidCatalog.worker.ts` (becomes `.task.ts`), and its create site;
- delete: `src/utils/worker/runDisposableWorker.ts`, `tests/utils/worker/runDisposableWorker.test.ts`, and the `BuildRunner` type and injection seam.

**Steps:**
- Rename each worker body to `*.task.ts` with `npm run move-files -- <from> <to>` (`--dry` first); never `git mv`. Rewrite the body as a named pure function; add rows `pointBuffer` and `asteroidCatalog` to `TASKS`.
- `bakePointBufferInWorker` keeps `cloneGalaxyCatalogForTransfer`'s copy-before-send reason in its doc (the picker and InfoCard still read the originals), then calls `runTask('pointBuffer', ...)`.
- The asteroid slot calls `runTask('asteroidCatalog', file)`. The `DecodeWorker` parameter of `createAsteroidsSlot` goes; fix callers. The ArrayBuffer arg is cloned by the pool; if the decode input must be transferred (it is the whole file), add a `transfer` option to `runTask` only if the phone A-B shows the clone costs; otherwise leave it.
- Since Node tests now run the task inline, `uploadGalaxyCatalog.test.ts` drops its injected runner and uses the real task.
- **No new test**: the existing upload test is the guard; deleting `runDisposableWorker.test.ts` is a valid deliverable.

### Task 5: Grow `AssetWiringRow.req` to `req(ctx)`

`review: yes`: the Layer contract (owner consented).

**Files:** `src/@types/loading/AssetWiringRow.d.ts`, `src/@types/loading/AssetReqCtx.d.ts` (create), `src/services/engine/wiring/reevaluateDemand.ts`, every `req:` site under `src/layers/**/*AssetRows.ts` and `src/**/assetRows`, `tests/services/engine/wiring/` (existing), `assetWiringRequestShape.test.ts`.

**Contract:**

```ts
export type AssetReqCtx = { readonly tier: Tier; readonly settings: Settings };
req: (ctx: AssetReqCtx) => R;
```

- Build one `AssetReqCtx` per row call from `state.tier` and `state.settings` (sites `reevaluateDemand.ts:49,74,76`).
- Mechanical sweep: `(tier) =>` becomes `({ tier }) =>`; `() => undefined` rows are untouched.
- Failing test first: `a row whose req reads a settings value reloads in place when that value changes, and not otherwise` (stub row through `evaluateRows`; asserts one `load` call after the settings change and none on a repeat frame).
- Keep `assetWiringRequestShape.test.ts` green; extend it only if it enumerates the old signature.

## PR 2: Earth mesh and LUT as task assets

### Task 6: Earth mesh asset row

`review: yes`: renderer resource contract.

**Files:** `src/layers/body/earth/tasks/earthMesh.task.ts` (create from `concatCubeSphereFaces`), `src/layers/body/earth/utils/concatCubeSphereFaces.ts` (stays the pure function the task wraps, or is inlined; keep one symbol per file), `src/layers/body/earth/render/earthRenderer.ts`, `src/layers/body/earth/@types/EarthRenderer.d.ts`, the Layer's `create.ts` and its asset rows file (create `earthAssetRows.ts`), `src/services/taskPool/taskRegistry.ts`.

**Contract:**

```ts
// EarthRenderer gains
setMesh(mesh: EarthMesh): void;   // uploads into meshBuffers; draws nothing until called
// asset row
{ key: 'earthMesh', slot: createAssetSlot({ name: 'earthMesh',
    fetch: () => runTask('earthMesh', EARTH_CUBESPHERE_FACE_RESOLUTION),
    commit: (mesh) => renderer.setMesh(mesh) }),
  req: () => undefined, demand: /* Earth body shown */, priority: /* next free rung */, gates: /* Earth's address */ }
```

- Read `meshBuffers.ts` first: capacity is known from the face resolution constant, so size at creation and fill on commit; if the resource only supports build-time data, extend `meshBuffers` with a `fill` and say so in the commit.
- The renderer draws nothing until `setMesh` ran (opacity 0 means no draw; `gates` holds fade at 0).
- Priority: distinct rank, not equal to any existing row (the queue breaks ties by array order).
- Failing test first: `the Earth renderer draws no triangles before setMesh` (drawCount 0 on a mock device) if the renderer exposes a testable draw count; otherwise none.

### Task 7: Schwarzschild LUT asset row

`review: yes`.

**Files:** `src/layers/blackHoles/lensing/tasks/deflectionLut.task.ts` (create), `src/layers/blackHoles/lensing/render/blackHoleLensingRenderer.ts` (modify, `:39`), its `@types`, the Layer's asset rows file, `taskRegistry.ts`.

- Same shape as Task 6: `fetch: () => runTask('deflectionLut', 512)`, `commit` uploads the LUT texture/buffer; the renderer draws no lensing until committed.
- Demand follows the lensing layer's shown key; `gates` if the thing is one item's whole data, else none (say which in the row comment).
- **No new test** beyond Task 6's pattern (constant plumbing).
- Backlog: remove the `docs/BACKLOG.md` index lines "Black-hole deflection LUT is built at boot" and "Earth cube-sphere mesh costs 6–25 ms at boot" (index lines only, no detail files).
- PR 2 gate: phone A-B per spec Measurement; deep links `#focus=body-earth` and a black-hole link. Also time-to-Earth at boot (first Earth frame, main vs branch, 3 runs): Earth draws at boot and now waits on a worker round trip, so a clear regression halts the PR and is a finding.

## PR 3: sampled trails as an asset row

### Task 8: Prep: trails take tracks as data

**Files:** `src/utils/trails/buildSampledTrails.ts`, `src/utils/exhibits/mission/bodyPositionMpcAt.ts`, `src/utils/orbit/withLaunchAscent.ts` (callers), tests under `tests/utils/trails/`, `tests/utils/exhibits/mission/`.

**Contract:**

```ts
export function buildSampledTrails(tracks: readonly SampledTrack[], ids: readonly SceneBodyId[]): SampledTrail[];
// bodyPositionMpcAt gains a lookup variant; the registry variant delegates to it
export function bodyPositionMpcAtFrom(lookup: (id: string) => SampledTrack | undefined, id, days): Vec3;
```

- Nothing in `buildSampledTrails` reads `trajectoryRegistry`; planet ephemerides stay pure.
- Failing test first: `buildSampledTrails over passed tracks equals the registry-backed result` (build once from the registry, once from the same tracks passed in; deep-equal).
- Own commit, first of the PR.

### Task 9: The `sampledTrails` task and the `sampledTracks` asset row

`review: yes`: Redux saga removal and a registry writer.

**Files:** `src/utils/trails/sampledTrails.task.ts` (create; wraps `buildSampledTrails`), `src/services/bodies/sampledTracksAssetRows.ts` (create), `src/services/bodies/loadSampledTracksSaga.ts` (delete), its registration site, `src/services/bodies/trajectoryRegistry.ts` (doc), `src/layers/**` that composes it, `taskRegistry.ts`.

**Contract:**

```ts
// slot value: { tracks, trails }, deeply readonly. The registry holds the same track objects
// (shared references, no copy); nothing mutates a track after parse.
type SampledTracksAsset = { readonly tracks: readonly SampledTrack[]; readonly trails: readonly SampledTrail[] };
fetch: async (_req, signal) => {
  const tracks = await fetchAndParseAll(ids, signal);   // the saga's fetchTracks, warn-and-skip per id
  return { tracks, trails: await runTask('sampledTrails', tracks, ids) };
}
commit: ({ tracks, trails }) => { tracks.forEach(trajectoryRegistry.set); renderer.setTrails(trails); requestRender(); }
```

- Owner ruling (2026-12-21): the slot value keeps `{ tracks, trails }` as shared, immutable references; no handoff variable. `SampledTrack` and `SampledTrail` fields are `readonly`; their typed arrays are never written after parse or build.

- Demand: engine ready (the saga's `take(isEngineReady)`); no release. Check `AssetDemand.d.ts` for the always-on form and use it.
- A failed track still warns and stays absent; the others load.
- Registry stays: its 7 other readers (`deriveBodyStates`, `bodyRelativeState`, `bodyPositionMpcAt`, `bodyPresent`, `sampledBodies`, `LayerGuides`, `sampledTrailsPass`) read it synchronously. Update the two comments (`sampledBodies`, `LayerGuides`) that name the saga.
- Failing test first: `a track that fails to fetch is absent while the others commit to the registry`.

### Task 10: Pass reads committed trails; delete the memo

**Files:** `src/services/engine/frame/passes/sampledTrailsPass.ts`, `src/utils/trails/memoSampledTrails.ts` (delete), `src/services/gpu/renderers/bodies/` (sampled trail renderer: `setTrails`, drop `ensureTracks`), their tests, `docs/backlog/2026-12-21-sampled-trails-boot-cost.md` (delete), `docs/BACKLOG.md` (remove line 216).

- The pass no longer builds; it draws what the renderer holds. `setTrails` packs hi/lo and uploads once per commit (the upload stays on the main thread, one call).
- Delete `memoSampledTrails` and its test with the module `let memo`.
- Backlog: remove the sampled-trails item and its detail file. `2026-12-21-phone-boot-freeze.md` is NOT removed: it also covers pipeline compiles and the GPU fluid cost (still open).
- PR 3 gate: phone A-B, deep link to a Voyager trail.

## PR 4: the field model as a task asset

### Task 11: Prep: the model as one plain-data value

`review: yes`.

**Files:** `src/layers/milkyWay/field/@types/GalaxyFieldModel.d.ts`, `src/layers/milkyWay/field/subsystems/createGalaxyFieldModel.ts`, `src/layers/milkyWay/field/stages/@types/FieldState.d.ts`, the 6 reader files (`galaxyFieldStages.constants.ts`, `buildDigDispatchInput.ts`, `buildDustDispatchInput.ts`, `createFieldProbe.ts`, `encodeField.ts`, `planField.ts`), `src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluid.ts`, `buildGalaxyIsmMapArmForcing.ts`, `buildGalaxyIsmMapFluidEvents.ts`, the five tests named in the spec.

**Contract:**

```ts
export type GalaxyFieldModel = {
  readonly centralField: GalaxyFieldMixtureResult;
  readonly dustHeaderLanes: DustHeaderLanes;
  readonly dustBudget: PlaceDustBudget | null;
  readonly digBudget: DigVeilBudget | null;
  readonly fieldPack: { packed: Float32Array; counts: FieldSliceCounts };
  readonly hiiPack: { packed: Float32Array; segments: readonly HiiSegment[] };
  readonly armForcing: IsmMapArmForcing;
  readonly fluidEvents: IsmMapFluidEvents;
};
export function computeGalaxyFieldModel(input: GalaxyFieldMixtureInput): GalaxyFieldModel; // sync, inline
```

- Still computed on the main thread this task (inline), so it is a pure refactor: 33 `.get(input)` reads become property reads; `dispatchIsmMapFluid` reads `model.armForcing` / `model.fluidEvents` instead of building them.
- `planField` keeps throwing on a null input; callers hold the model from `FieldState.model`.
- Existing five tests stay green with no new test. Own commit, first of the PR.

### Task 12: The `fieldModel` task, input protocol, merge

`review: yes`: stateful worker, identity logic.

**Files:** `src/layers/milkyWay/field/tasks/fieldModel.task.ts`, `src/layers/milkyWay/field/utils/reuseEqualInput.ts`, `src/layers/milkyWay/field/utils/mergeFieldModelReply.ts` (create), `src/layers/milkyWay/field/subsystems/createGalaxyFieldModel.ts` (the node graph the task holds), `taskRegistry.ts` (row pinned to worker 0), tests.

**Contract:**

```ts
export type FieldModelReply = { readonly seq: number; readonly changed: Partial<FieldModelOutputs> };
export function fieldModel(input: GalaxyFieldMixtureInput, base: number): FieldModelReply; // the worker holds the 9 nodes + previous input
export function mergeFieldModelReply(prev: GalaxyFieldModel | null, reply: FieldModelReply): GalaxyFieldModel;
export function reuseEqualInput(prev: GalaxyFieldMixtureInput | null, next: GalaxyFieldMixtureInput): GalaxyFieldMixtureInput;
```

- Main sends the full input every call, with `base` = the seq of the model it holds, or -1.
- `reuseEqualInput` (worker side) returns, per sub-object, the previous object when deep-equal, so `createDerived`'s `Object.is` keys work unchanged.
- The worker returns only nodes changed since its last reply when `base` equals its last reply's `seq`, else every output. A dropped result needs no reset: the next `base` mismatches.
- Failing tests first:
  - `an unchanged tuning returns an empty delta`.
  - `moving only fieldTuning.arms recomputes the arms-keyed nodes and no others` (counter in a stub graph).
  - `mergeFieldModelReply keeps the identity of unchanged outputs`.
  - `a base mismatch returns every output`.

### Task 13: The `fieldModel` asset row; remove #1237's planner gate

`review: yes`: planner and Layer wiring.

**Files:** `src/layers/milkyWay/field/fieldModelAssetRows.ts` (create), `src/layers/milkyWay/create.ts`, `src/layers/milkyWay/@types/MilkyWayRuntime.d.ts`, `src/layers/milkyWay/field/host/utils/milkyWayFieldHostTuningFor.ts` (stable identity doc), `src/layers/milkyWay/field/stages/utils/syncField.ts`, `src/layers/milkyWay/frame.ts` (the planner gate), `tools/galaxy-renderer/src/engine/createGalaxyEngine.ts`.

**Contract:**

```ts
{ key: 'milkyWayFieldModel', slot, req: ({ settings }) => ({ tuning: fieldTuningFor(settings.milkyWay.field.dust) }),   // no tier: the ISM grid and fluid depend on the tuning only
  demand: /* milkyWayDisk visible */, priority: /* free rung */, gates: /* milkyWayDisk */ }
```

- `syncField` reads the committed model; before commit the stages do not run and the disk fade stays 0.
- Tool app: awaits `runTask('fieldModel', ...)` (through the worker pool in a browser; inline only under Node), then feeds `FieldState.model`; its knob changes go through the same deep-equal reuse.
- Remove #1237's planner gate in `src/layers/milkyWay/frame.ts` (`milkyWayPlanner`, `fade: 'milkyWayDisk'`): the line `const wanted = parts.field && (runtime.fieldState.active || fade > 0);` goes. The planner instead passes the committed model (null before commit) to `syncField`, and `tuning` is `parts.field ? runtime.fieldTuningFor(settings.field.dust) : null`. The `fade: 'milkyWayDisk'` on the planner stays (it drives the disk fade). Its test goes if it only tested that gate.
- Failing test first: `the field model slot loads when milkyWayDisk becomes visible and not before`, and `a dust toggle reloads in place and keeps the old model drawing until the new one commits`.

### Task 14: Phone A-B and closing

- Measure per spec Measurement; record numbers in the PR.
- Backlog: remove the "Build the Milky Way field host on first draw" line from `docs/BACKLOG.md` and its detail file `docs/backlog/2026-12-21-milky-way-field-host-first-draw.md` (both still present; asset demand covers them).
- `2026-12-21-phone-boot-freeze.md` stays (GPU fluid cost and pipeline compiles remain).
- `/feature-done`: move this plan and spec to `completed/`.

## Definition of Done

- [x] **Inventory:** `runTask`, the pool, `TASKS`, `Plain`, `taskFilePurity.test.ts`; `AssetReqCtx` and `req(ctx)`; task files `earthMesh`, `deflectionLut`, `sampledTrails`, `fieldModel`, `pointBuffer`, `asteroidCatalog`; asset rows for Earth mesh, LUT, sampled tracks, field model.
- [x] **Deleted:** `runDisposableWorker` (+ test), `BuildRunner`, the `DecodeWorker` injection, `loadSampledTracksSaga`, `memoSampledTrails`, #1237's planner gate, the `Derived` field-model handles.
- [x] **Production build:** the module worker with lazy `import()` runs on desktop and on the phone (Task 1 evidence in PR 1).
- [x] **Smoke, phone A-B vs main:** `#focus=milkyWay` boot has no ~140 ms main-thread frame and the longest frame gap is lower; the disk fades in after the model commits; a dust toggle swaps the model with no flash. — Measured 2026-12-22: `loaded` 7.49/7.22/6.93 s vs main 8.62/7.44/8.09 s; longest gap unchanged at ~1.4 s, now the GPU fluid run after the model commits (deferred: ISM fluid GPU cost, next PR).
- [x] **Smoke:** `#focus=body-earth` shows Earth after the mesh commit with no flash; a black-hole link shows lensing after the LUT commits; a Voyager trail draws after the tracks commit and the first frame has no ~50 ms build.
- [x] **Smoke:** point-catalog and asteroid loads still complete through the pool; HDR, tier swap and retry unchanged.
- [x] **Tool app:** `tools/galaxy-renderer` field, ISM view and knobs still work.
- [x] **Backlog:** sampled-trails item and detail file removed (PR 3); the field-host-first-draw item and detail file removed (PR 4); the deflection-LUT and Earth-mesh index lines removed (PR 2); `phone-boot-freeze` stays.
- [x] **Deferred (out of scope):** label director, ISM fluid GPU cost, SGP4 worker, mcpm-workbench transport, replacing the registry's module state, task cancellation.
