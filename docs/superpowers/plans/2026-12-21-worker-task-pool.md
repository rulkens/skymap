# Worker task pool — plan

Spec: [`../specs/2026-12-21-worker-task-pool-design.md`](../specs/2026-12-21-worker-task-pool-design.md).
Four PRs, each from the one before's merge: **PR 1** pool + grown `req` (Tasks 1-5), **PR 2** Earth mesh + LUT (Tasks 6-7),
**PR 3** sampled trails (Tasks 8-10), **PR 4** field model (Tasks 11-14). Backlog removals are in the PR that picks the item up.

## PR 1: the pool and the grown `req`

### Task 1: Prove a module worker with lazy `import()` in the production build

`review: yes`: build and runtime tooling.

**Files:** `src/services/worker/taskWorker.ts` (create), `src/services/worker/taskRegistry.ts` (create, one throwaway-free row `ping`), `src/services/worker/pingTask.task.ts` (create), `vite.config.ts` (modify if needed).

- Set `worker.format: 'es'` if the build refuses the module worker or code-splitting.
- Spawn `new Worker(new URL('./taskWorker.ts', import.meta.url), { type: 'module' })` from a temporary dev hook; call `ping` through a lazy `() => import('./pingTask.task')`.
- Verify: `npm run build`, serve the build, the worker loads the chunk and answers. Also on the phone (`npm run phone -- serve --build --port <n>`): Brave runs it.
- Keep `ping` only if a later task needs it as the pool's smoke row; otherwise delete it in Task 2.
- **No unit test.** The evidence is the production build running on desktop and phone; record the result in the PR body.

### Task 2: `runTask`, the pool, `Plain`

**Files:** `src/services/worker/runTask.ts`, `src/services/worker/taskPool.ts`, `src/services/worker/taskWorker.ts`, `src/services/worker/taskRegistry.ts`, `src/services/worker/@types/Plain.d.ts`, `src/services/worker/@types/TaskFn.d.ts`, `src/services/worker/transferablesOf.ts` (all create), `tests/services/worker/` (create).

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

**Files:** `src/layers/body/earth/tasks/earthMesh.task.ts` (create from `concatCubeSphereFaces`), `src/layers/body/earth/utils/concatCubeSphereFaces.ts` (stays the pure function the task wraps, or is inlined; keep one symbol per file), `src/layers/body/earth/render/earthRenderer.ts`, `src/layers/body/earth/@types/EarthRenderer.d.ts`, the Layer's `create.ts` and its asset rows file (create `earthAssetRows.ts`), `src/services/worker/taskRegistry.ts`.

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
- PR 2 gate: phone A-B per spec Measurement; deep links `#focus=body-earth` and a black-hole link.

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
// value of the slot
type SampledTracksAsset = { tracks: readonly SampledTrack[]; trails: readonly SampledTrail[] };
fetch: async (_req, signal) => {
  const tracks = await fetchAndParseAll(ids, signal);   // the saga's fetchTracks, warn-and-skip per id
  return { tracks, trails: await runTask('sampledTrails', tracks, ids) };
}
commit: ({ tracks, trails }) => { tracks.forEach(trajectoryRegistry.set); renderer.setTrails(trails); requestRender(); }
```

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

### Task 12: The `fieldModel` task, token protocol, merge

`review: yes`: stateful worker, identity logic.

**Files:** `src/layers/milkyWay/field/tasks/fieldModel.task.ts`, `src/layers/milkyWay/field/utils/tokenise.ts`, `src/layers/milkyWay/field/utils/mergeFieldModelDelta.ts` (create), `src/layers/milkyWay/field/subsystems/createGalaxyFieldModel.ts` (the node graph the task holds), `taskRegistry.ts` (row pinned to worker 0), tests.

**Contract:**

```ts
export type Tokened<T> = { readonly token: number; readonly value: T | null };
export function fieldModel(input: FieldModelInput): FieldModelDelta; // the worker holds the 9 nodes + token cache
export function mergeFieldModelDelta(prev: GalaxyFieldModel | null, delta: FieldModelDelta): GalaxyFieldModel;
```

- Main: a `WeakMap<object, number>` per sub-object identity; a sent-token set; `value: null` for tokens the worker has.
- Worker: token -> value cache; node keys are token integers; evicts tokens absent from the latest input.
- A dropped (superseded) result resets the main side's sent-token set and last outputs, so the next call resends in full.
- Failing tests first:
  - `an unchanged tuning sends no values and returns an empty delta`.
  - `moving only fieldTuning.arms recomputes the nodes keyed on arms and no others` (counter in a stub graph).
  - `mergeFieldModelDelta keeps the identity of unchanged outputs`.
  - `a dropped result makes the next call resend every token`.

### Task 13: The `fieldModel` asset row; remove #1237's planner gate

`review: yes`: planner and Layer wiring.

**Files:** `src/layers/milkyWay/field/fieldModelAssetRows.ts` (create), `src/layers/milkyWay/create.ts`, `src/layers/milkyWay/@types/MilkyWayRuntime.d.ts`, `src/layers/milkyWay/field/host/utils/milkyWayFieldHostTuningFor.ts` (stable identity doc), `syncField.ts`, the planner (remove #1237's visibility gate), `tools/galaxy-renderer/src/engine/createGalaxyEngine.ts`.

**Contract:**

```ts
{ key: 'milkyWayFieldModel', slot, req: ({ settings }) => ({ tuning: tuningFor(settings.dust) }),
  demand: /* milkyWayDisk visible */, priority: /* free rung */, gates: /* milkyWayDisk */ }
```

- `syncField` reads the committed model; before commit the stages do not run and the disk fade stays 0.
- Tool app: awaits the inline `runTask('fieldModel', ...)`, then feeds `FieldState.model`; its knob changes flow through the same tokens.
- Remove the planner gate #1237 added (its visibility check), since asset demand subsumes it; its test goes if it only tested that gate.
- Failing test first: `the field model slot loads when milkyWayDisk becomes visible and not before`, and `a dust toggle reloads in place and keeps the old model drawing until the new one commits`.

### Task 14: Phone A-B and closing

- Measure per spec Measurement; record numbers in the PR.
- Backlog: `docs/backlog/2026-12-21-milky-way-field-host-first-draw.md` and its `docs/BACKLOG.md` line (215) are covered by the asset demand gate if #1237 has not already removed them; check and remove only if fully covered.
- `2026-12-21-phone-boot-freeze.md` stays (GPU fluid cost and pipeline compiles remain).
- `/feature-done`: move this plan and spec to `completed/`.

## Definition of Done

- [ ] **Inventory:** `runTask`, the pool, `TASKS`, `Plain`, `taskFilePurity.test.ts`; `AssetReqCtx` and `req(ctx)`; task files `earthMesh`, `deflectionLut`, `sampledTrails`, `fieldModel`, `pointBuffer`, `asteroidCatalog`; asset rows for Earth mesh, LUT, sampled tracks, field model.
- [ ] **Deleted:** `runDisposableWorker` (+ test), `BuildRunner`, the `DecodeWorker` injection, `loadSampledTracksSaga`, `memoSampledTrails`, #1237's planner gate, the `Derived` field-model handles.
- [ ] **Production build:** the module worker with lazy `import()` runs on desktop and on the phone (Task 1 evidence in PR 1).
- [ ] **Smoke, phone A-B vs main:** `#focus=milkyWay` boot has no ~140 ms main-thread frame and the longest frame gap is lower; the disk fades in after the model commits; a dust toggle swaps the model with no flash.
- [ ] **Smoke:** `#focus=body-earth` shows Earth after the mesh commit with no flash; a black-hole link shows lensing after the LUT commits; a Voyager trail draws after the tracks commit and the first frame has no ~50 ms build.
- [ ] **Smoke:** point-catalog and asteroid loads still complete through the pool; HDR, tier swap and retry unchanged.
- [ ] **Tool app:** `tools/galaxy-renderer` field, ISM view and knobs still work.
- [ ] **Backlog:** sampled-trails item and detail file removed (PR 3); the field-host-first-draw item removed if fully covered (PR 4); `phone-boot-freeze` stays.
- [ ] **Deferred (out of scope):** label director, ISM fluid GPU cost, SGP4 worker, mcpm-workbench transport, replacing the registry's module state, task cancellation.
