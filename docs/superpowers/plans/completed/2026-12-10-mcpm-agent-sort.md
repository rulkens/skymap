# MCPM agent sort and exact grid adds: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development under the lean
> protocol in `docs/superpowers/conventions/sdd-execution.md`. Steps use checkbox (`- [ ]`) syntax for tracking.
> **Shader tasks (load the `wesl-shaders` skill first): T1, T2.** T3 binds their slots from TS.

**Goal:** propagate ~84 → ~5 ms per step at the anchor box (712×1200×728, 10M agents) by sorting the running
agents into raster-order bricks every 16 steps, with every grid add made exact by a CAS on the containing
32-bit word, so the sort loses no mass. Normal and frozen modes both.

**Architecture:**
- **Exact adds.** Propagate stops seeing `deposit`/`trace` as `array<GridElem>`. It binds the same two buffers,
  at the same slots, as `array<atomic<u32>>` words, through a new `mcpm/gridWords.wesl`. Every add is a
  compare-exchange loop on the word (two packed f16 voxels, or one f32 by bitcast). Decay, histogram, the
  renderers and readback keep the plain `GridElem` view; byte layout is unchanged.
- **Agent sort.** A GPU counting sort over rows `[nDataPoints, runCount)`, keyed by the raster linear index of
  the agent's 32×4×4 brick: count (atomic, keeps the rank within the brick) → exclusive scan → destination row
  → one scatter per lane through one scratch lane, copied back. Catalog rows `[0, nDataPoints)` and the
  never-run tail `[runCount, items)` stay put. `createMcpmHarness.step()` encodes it ahead of the step in the
  same submit when `iteration % 16 === 0`.
- No store, saga or UI change. Reset, rebuild and device loss all restart `iteration` at 0, so the first step
  after any of them sorts. The warm-up touches no agent and never sorts.

**Tech stack:** TypeScript, WebGPU, WESL (`weslStaticPlugin`), Vitest.

**Inputs (read before T1):**
- `.claude/desk/mcpm-coherent-access-proposals.md` (layout study, §3 measurement design).
- `.claude/desk/mcpm-optimization-notes.md` from "Spike" on: the "Coherent access" RESULT bullets, the
  exact-accumulation RESULT and the user's RULINGS.
- Scratchpad (session-local, may be cleared by a reboot), `S=/private/tmp/claude-501/-Users-rulkens-Development-js-repperjs/edab7c0e-dea1-43dc-b93e-66ae99276094/scratchpad`:
  `$S/probe/probe.patch` and `$S/probe/probe-accum.patch` (working scratch CAS + debug handle),
  `$S/probe/probeLib.js` (`expectedMass`), data in `$S/probe/{main,second,third}/probe.json` and
  `$S/probe/accum/second/probe.json`; timing harness `$S/timing/{runTiming.ts,gpuProfiler.js}`;
  A/B baselines `$S/ab/out/`.

## Rulings this plan carries (user, 2026-12-10)

1. Plan, then subagent-driven execution.
2. Normal mode is in scope: the deposit add (catalog rows and agents) gets the same exact CAS. The probes never
   ran it, so T1 and T4 verify it.
3. Matching statistics suffice: no id lane; RNG seeds keep following the row index, so a seed no longer
   reproduces a run bitwise once agents move rows.
4. The +0.13% trace-mass shift from removing today's race is accepted.

## Global constraints

- Memory: the sim sits near the device buffer limit the GPU bar measures against (`simMemoryZone`). The sort
  adds two full lanes and a bucket table (+88 MB at the anchor box); P4 returns 40 MB. Net +48 MB, all counted
  by `estimateGridBudgetBytes` after P3.
- Propagate binds 8 storage buffers, the default `maxStorageBuffersPerShaderStage`: T1 retypes two of them and
  adds none. Every sort pass binds at most 5.
- Each GPU submit stays at a few seconds at most. A sort is ~10 ms; it rides the step's submit.
- The frozen-deposit spike (commits `a3472d605`..`641853af4`) stays as it is: `FROZEN_DEPOSIT`, `warmUpDeposit`,
  `watchDepositWarmupSaga` and `selectSimStepMode` are not touched.
- Frozen mode exists only at agent deposit 0 (`selectDepositFreeze.ts:9`), so the A/B matrix is three runs:
  normal d0, normal d0.005, frozen d0.
- Grid dims are multiples of 8 (`GridBox.dims`, `@types/grid/GridBox.d.ts:15`), so a grid is a whole number of
  u32 words in both elements. No buffer rounding is added; `gridWords.wesl`'s header states the invariant.
- Comments per `comments.md`: module header ≤ 10 lines. `type`, never `interface`. One symbol per file under
  `@types/`; one-constant files are `<camelCase>.constant.ts`.
- Move or rename files only with `npm run move-files -- <from> <to>` (`--dry` first).
- The dev server (`npm run mcpm-workbench`, :5500) stays running; the timing and A/B drivers hardcode
  `http://localhost:5500/`.
- Scratch verification code (the `window.__mcpm` debug handle, sort checks, mass sums) is never committed.
- No push. Packaging of prep vs feature (one PR or two) is the user's call at execution start; commits are
  ordered so either works.

## Ground preparation (refactor-ground, 2026-12-10)

**Ideal diff.** Exact adds: two declarations in io.wesl's slot registry, one new WESL module, two racy
functions deleted from grid.wesl, propagate's imports retargeted, one constant merged into propagate's
pipeline creation. Sort: one new WESL folder, one new host module, three rows in the buffer-size table, one
line in `step()`.

**Greenfield cross-check.** A fresh agent, given only the requirements, derived the same buffers (a
dual-use u32 lane, one f32 scratch lane, a 32×4×4 bucket table, a tiny scan-sum buffer), the same
scatter-one-lane-at-a-time staging, and "the WGSL declaration sets the type, not the GPUBuffer". It diverged in
three places:

| Greenfield | This plan | Resolution |
|---|---|---|
| Frozen propagate binds deposit plain read-only; normal binds it atomic: two propagate pipelines differing in layout | One propagate module, deposit always atomic words; sensing goes through `atomicLoad` | Kept one module: a second variant forks the spike's `FROZEN_DEPOSIT` path and the bind-group layouts. **Cost if wrong:** `atomicLoad` sensing is unmeasured. T1 gates it (natural-order frozen propagate within 5% of baseline). On a miss: halt, user rules on the two-module split |
| Each sort stage its own submit, a `SortSchedule` state machine blocking propagate between stages | The whole sort is encoded ahead of the step in the same submit | Queue order already makes a torn sort impossible; a sort is ~10 ms, far under the submit cap. The state machine buys nothing |
| One `GridElement {kind, voxelsPerWord, bytesPerVoxel}` descriptor generating WGSL text | Existing `GridElement` union; the words module picks pack-vs-bitcast with a no-default `override GRID_ELEM_PACKED: bool` that the harness sets from `element` | No inherited-shape tension: the incumbent union already drives `BYTES_PER_ELEMENT` and `specializeGridElement`. The override selects code; a type change would need text, and the words module has no type to change |

**Verdicts per touchpoint.**

| Touchpoint | Verdict | Missing joint → prep |
|---|---|---|
| Run range `[nDataPoints, runCount)` the sort needs | bolt-on: `encodeStep.ts:56-62` owns the truncation maths privately; the sort would copy it | **P1** `propagateRunCount` |
| Six agent lanes, now a fourth hand list (the sort's scatter) | bolt-on: listed by hand in `createGridBuffers.ts:32-37`, `createMcpmHarness.ts:244-251`, `:304-309` | **P2** `AGENT_LANES` registry, in io.wesl slot order |
| Three new buffers counted by the memory estimate | bolt-on: `estimateGridBudgetBytes.ts:10` hand-counts `AGENT_LANES = 7`; `planGridBudget.ts:29-37` re-derives sizes privately | **P3** one buffer-size table, `simBufferBytes` |
| Room in the budget | `densities` is a full lane but only `nDataPoints` entries are used (backlog, "densities allocated as a full agent lane") | **P4** right-size it: one row in P3's table |
| Word views of deposit/trace | growth: two declarations in io.wesl's slot registry + `gridWords.wesl` | none |
| Propagate's module creation | growth: `propagatePipelineWith` (`createMcpmHarness.ts:150-157`) is the one site every propagate pipeline passes | none |
| Sort kernels and encode | growth: new `mcpm/agentSort/` folder, new `src/sim/sort/` | none |
| Sort cadence | growth: one guard in `step()`; `iteration` already resets on reset/rebuild | none |

Prep P1–P4 are behaviour-preserving except P4 (memory only) and land as their own commits, first.

**Adjacent findings (not in this plan):** none new. The `estimateGridBudgetBytes` hand count is absorbed by P3.

## Decisions made while planning

- **Brick 32×4×4, raster order, no rank table.** Probe: 32×4×4 and 4³ tie (3.8 ms racy, ~5.2 ms with CAS);
  32×4×4 needs 1.26M buckets against 4³'s 9.7M. Morton and Hilbert were ~50% slower on the raster grid.
- **Interval 16.** Coherence measured 3.7 ms sorted → 4.3 after 16 replays → 5.1 after 32. T4 compares 16 and 24
  and keeps the faster amortised total.
- **`sortDest` holds the rank within a brick, then the destination row.** A value-over-time reuse, confined to
  one `encode()`: a second u32 lane would cost 41 MB of a budget at its limit.
- **Small sort buffers belong to the sort.** The uniform and the scan's block sums are KB-scale and shaped by the
  scan's block size, so `createAgentSort` owns them. The three that scale with lanes or voxels are rows in P3's
  table, which allocation and budget both read.
- **Two element mechanisms, one source.** Decay and histogram keep the `alias GridElem` text rewrite (a type);
  propagate gets `GRID_ELEM_PACKED` (code). Both derive from `element` in `createMcpmHarness`.

## Entanglement radar over this plan (design time, 2026-12-10)

| Where | Braid | Verdict |
|---|---|---|
| io.wesl and `agentSort/io.wesl`: two views at one slot (`deposit`/`depositWords`, `trace`/`traceWords`, `bucketCounts`/`bucketOffsets`) | one buffer × two WGSL types | **Essential**: WGSL types a buffer per declaration and has no f16 or plain-read view of an atomic. "One view per pass" is made structural: the linker emits only reachable declarations, and T1's test fails if linked propagate reaches a `GridElem` view |
| `sortDest`, rank then destination | value × time | **Accidental, kept**: confined to one `encode()`, no reader outside it; the un-braided shape costs 41 MB. Logged as a decision above |
| Element picked by text rewrite (decay, histogram) and by override (propagate) | type selection × code selection | **Essential**: an override cannot change a type, and the words module has none to change. One source, `element` |
| Sort buffers split across `GridBuffers` and `AgentSort` | budget facts × scan implementation | **Un-braided**: they vary independently; the budget table never learns the scan's block size |
| Run range copied into the sort | same fact twice | **Removed** by P1 |
| `AGENT_LANES = 7` hand count, lane lists ×3 | same fact in N places | **Removed** by P2, P3 |
| Was: a frozen-only propagate variant with a read-only deposit (greenfield) | mode × binding layout | **Not adopted**: one module, one layout; T1's timing gate decides whether the split is ever needed |

No section of this plan teaches a special case the code could remove. The two "stay put" row ranges (catalog,
never-run tail) are essential: catalog rows never move, and the tail never runs; both come from one value,
`propagateRunCount`.

## Open points for the user

1. **Packaging:** prep P1–P4 as their own PR, or everything on one PR. Asked at execution start.
2. **`atomicLoad` sensing** is unmeasured. If T1's gate misses, the choice is a second propagate module for frozen
   mode (deposit plain) or accepting the cost.
3. **Normal-mode exact deposit** was never probed. If T1's A/B leaves the seed floor, the choice is to keep it
   (a fidelity change on the normal path) or keep the deposit add racy in normal mode.
4. **+48 MB** at the anchor box: Auto fit and the GPU bar see it, so the largest box that fits shrinks slightly.

## Review focus

1. **Neighbour preservation in the f16 CAS.** The new word keeps the other voxel's 16 bits as they were, never
   re-packed through a float. Voxel `i` is the low half of word `i >> 1` when `i` is even (little-endian).
2. **The sort range.** Rows `[0, nDataPoints)` and `[runCount, items)` are bitwise unchanged by a sort; the brick
   coordinate is clamped to `[0, bricksPerAxis − 1]` (a position can round to exactly `dims` after `modFloor`, and
   an unclamped key writes out of the bucket table).
3. **Destination computed before any scatter.** The scatter of the x lane changes x; nothing may recompute a key
   after it.
4. **No `GridElem` in linked propagate.** A stray `grid::loadTrace` import puts a second binding at slot 2, which
   fails only at `createShaderModule`, on a GPU.

---

## Task 0: Baseline timing on HEAD

No code. Perf skill: measure before and after.

- [x] With :5500 serving this worktree's HEAD, run
  `npx tsx $S/timing/runTiming.ts $S/timing/out sort-base-normal 0 1 400` and
  `npx tsx $S/timing/runTiming.ts $S/timing/out sort-base-frozen 0 1 400 frozen`.
- [x] Record per-pass GPU ms (propagate, decay, histogram, raymarch) and steps/s in the ledger. Expect propagate
  72–84 ms natural order, frozen ~7.6 steps/s.

## P1: Extract the propagate run count

**Files:** create `packages/mcpm-workbench/src/sim/propagateRunCount.ts`,
`packages/mcpm-workbench/src/sim/quirkDispatchTruncation.constant.ts`,
`packages/mcpm-workbench/tests/src/sim/propagateRunCount.test.ts`; modify
`packages/mcpm-workbench/src/sim/encodeStep.ts`.

**Contract:**

```ts
/** Rows propagate runs: [0, n). Whole 100,000-row slices under QUIRK_DISPATCH_TRUNCATION, else every item. */
export function propagateRunCount(items: number): number;
```

**Behaviour:** `QUIRK_DISPATCH_TRUNCATION` and its doc move from `encodeStep.ts:7-20` into its own constant file.
`encodeStep` derives `gridZ = propagateRunCount(items) / perSlice` for propagate and the histogram. The warm-up's
ceil over catalog rows (`encodeDepositWarmup.ts:22-26`) is a different range and stays.

- [x] Test `propagateRunCount keeps whole 100,000-row slices`: 10,324,901 → 10,300,000; 200,000 → 200,000.
- [x] `npm test -- propagateRunCount encodeStep`; `npm run typecheck:fast`.
- [x] Commit `refactor(mcpm): give the propagate run count one home`.

## P2: One registry of the agent lanes

**Files:** create `packages/mcpm-workbench/@types/sim/AgentLane.d.ts`,
`packages/mcpm-workbench/src/sim/agentLanes.constant.ts`; modify
`packages/mcpm-workbench/src/sim/createMcpmHarness.ts`,
`packages/mcpm-workbench/tests/src/sim/dispatchSlots.parity.test.ts`.

**Contract:**

```ts
// @types/sim/AgentLane.d.ts
export type AgentLane = {
  readonly buffer: 'agentX' | 'agentY' | 'agentZ' | 'agentPhi' | 'agentTheta' | 'agentWeight'; // GridBuffers key
  readonly seeded: keyof SeededAgents;
};
// src/sim/agentLanes.constant.ts — io.wesl slot order: lane i binds at @binding(3 + i)
export const AGENT_LANES: readonly AgentLane[];
```

**Behaviour:** `agentEntries` (`createMcpmHarness.ts:244-251`) and `uploadAgents` (`:295-310`) map over
`AGENT_LANES`. `GridBuffers` keeps its flat `agentX`..`agentWeight` fields. No behaviour change.

- [x] Test (in `dispatchSlots.parity.test.ts`) `AGENT_LANES binds each lane at its io.wesl slot`: for each entry,
  io.wesl's slot for the WGSL name equal to `buffer` is `3 + index`. Catches a swapped pair, which binds x as y
  silently.
- [x] `npm test -- dispatchSlots seedAgents`; `npm run typecheck:fast`.
- [x] Commit `refactor(mcpm): list the agent lanes once, in slot order`.

## P3: One buffer-size table for allocation and budget

**Files:** create `packages/mcpm-workbench/@types/sim/memory/SimBufferKey.d.ts`,
`packages/mcpm-workbench/@types/sim/memory/SimBufferBytes.d.ts`,
`packages/mcpm-workbench/src/sim/memory/simBufferBytes.ts`; modify
`packages/mcpm-workbench/src/sim/createGridBuffers.ts`, `.../src/sim/memory/estimateGridBudgetBytes.ts`,
`.../src/sim/memory/estimateBoxGpuBytes.ts`, `.../src/sim/memory/planGridBudget.ts`,
`.../@types/sim/memory/GridBudget.d.ts`, `.../src/sim/createMcpmHarness.ts`, and the callers' tests:
`tests/src/sim/memory/{planGridBudget,estimateBoxGpuBytes}.test.ts`,
`tests/src/ui/grid/SelectionControls/selectionSlidersForGiantCatalog.test.ts`.

**Contract:**

```ts
// @types/sim/memory/SimBufferKey.d.ts
export type SimBufferKey = 'depositA' | 'depositB' | 'trace' | AgentLane['buffer'] | 'densities';
// @types/sim/memory/SimBufferBytes.d.ts — key order is allocation order
export type SimBufferBytes = Readonly<Record<SimBufferKey, number>>;
// src/sim/memory/simBufferBytes.ts
export function simBufferBytes(dims: Vec3, lanes: SimLaneCounts, element: GridElement): SimBufferBytes;

// signature changes (SimLaneCounts replaces the pre-summed lane length)
export function createGridBuffers(device: GPUDevice, box: GridBox, lanes: SimLaneCounts, element: GridElement): GridBuffers;
export function estimateGridBudgetBytes(dims: Vec3, lanes: SimLaneCounts, element: GridElement): number;
export function planGridBudget(box: GridBox, lanes: SimLaneCounts, element: GridElement,
  limits: Pick<GPUSupportedLimits, 'maxBufferSize' | 'maxStorageBufferBindingSize'>): GridBudget;
// GridBudget.perBufferBytes: SimBufferBytes
```

**Behaviour:** `createGridBuffers` allocates one storage buffer per key of the table (label `mcpm-<key>`); the
fixed-size buffers (`histogram`, `histogramFlags`, `uniform`) stay as they are. `estimateGridBudgetBytes` is the
sum of the table; `AGENT_LANES = 7` and its comment go. `planGridBudget` refuses the first key over the limit,
in key order. Sizes unchanged in this task (`densities` still a full lane).

- [x] No new test: the hand-computed totals in `planGridBudget.test.ts:75-83` and `estimateBoxGpuBytes.test.ts`
  must pass unchanged. Only `perBufferBytes.agents` renames to `perBufferBytes.agentX`.
- [x] `npm test -- memory SelectionControls LoadCatalogDialog gridSlice voxelSize`; `npm run typecheck:fast`.
- [x] Commit `refactor(mcpm): size every sim buffer from one table`.

## P4: Right-size `densities`

**Files:** modify `packages/mcpm-workbench/src/sim/memory/simBufferBytes.ts`,
`packages/mcpm-workbench/@types/sim/GridBuffers.d.ts` (its doc line on `densities`),
`tests/src/sim/memory/{estimateBoxGpuBytes,planGridBudget}.test.ts`, `docs/BACKLOG.md`.

**Behaviour:** the `densities` row becomes `pointCount × 4` bytes. `histogram.wesl` writes it only for
`idx < nDataPoints`; `readbackHistogram` reads `nDataPoints` entries. −40 MB at the anchor box (41.3 → 1.3 MB).

- [x] Update the hand-computed expectations; rename the affected case to
  `estimateBoxGpuBytes counts densities per catalog point, not per lane`.
- [x] Delete the backlog line "mcpm-workbench: `densities` allocated as a full agent lane" (no detail file).
- [x] Smoke: load the anchor box on :5500, run 20 steps, the histogram panel still reads (a `densities` too small
  shows as a validation error in the console).
- [x] Commit `perf(mcpm): size the densities buffer to the catalog rows`.

## T1: Exact grid adds through a word view (shader)

`review: yes` · load `wesl-shaders`.

**Files:** modify `src/services/gpu/shaders/mcpm/io.wesl`, `src/services/gpu/shaders/mcpm/grid.wesl`,
`src/services/gpu/shaders/mcpm/propagate.wesl`; create `src/services/gpu/shaders/mcpm/gridWords.wesl`,
`packages/mcpm-workbench/tests/src/sim/propagateWordView.test.ts`; modify
`packages/mcpm-workbench/src/sim/createMcpmHarness.ts`,
`packages/mcpm-workbench/tests/src/sim/dispatchSlots.parity.test.ts`.

**Contract:**

```wgsl
// io.wesl: a second view of slots 0 and 2. A pass imports one view per slot, never both.
@group(1) @binding(0) var<storage, read_write> depositWords: array<atomic<u32>>;
@group(1) @binding(2) var<storage, read_write> traceWords: array<atomic<u32>>;

// gridWords.wesl
override GRID_ELEM_PACKED: bool; // no default: true = f16 (two voxels per word), false = f32 (one, by bitcast)
fn loadDepositWord(voxel: vec3<i32>) -> f32;            // 0 out of grid, as grid::loadDeposit
fn addDepositWord(voxel: vec3<i32>, amount: f32);       // exact; no-op out of grid
fn addTraceWord(voxel: vec3<i32>, amount: f32);         // exact; no-op out of grid
```

```ts
// createMcpmHarness.ts: every propagate pipeline gets the packing from `element`
propagatePipelineWith(label, constants) // constants merged with { GRID_ELEM_PACKED: element === 'f16' ? 1 : 0 }
```

**Behaviour:**
- Adds are an `atomicCompareExchangeWeak` loop on word `i >> 1` (f16) or `i` (f32). f16: unpack the voxel's half
  with `unpack2x16float`, add in f32, `pack2x16float`, splice the new 16 bits in; the neighbour's bits are copied
  unchanged. f32: `bitcast` both ways. The working scratch form is in `$S/probe/probe-accum.patch` (`accWrite`).
  Two near-identical loops (deposit, trace) are fine; a `ptr<storage>` parameter needs a WGSL language feature,
  check before using it.
- Propagate imports `inGrid`/`voxelIndex` from grid.wesl and its three grid calls from gridWords.wesl; nothing it
  reaches may reference `GridElem`. The linker emits only reachable declarations (verified 2026-12-10: decay's
  linked output carries no agent lanes), so linked propagate holds neither `deposit` nor `trace`.
- The harness creates the propagate module from the raw linked source, without `specializeGridElement` (it would
  throw: no alias to rewrite). Decay and histogram are unchanged.
- grid.wesl loses `addDeposit` and `addTrace` (propagate was their only caller) and the "racy forever" comment.
  gridWords.wesl's header (≤ 10 lines) says why: an f16 store can clobber the other voxel of its word, so a racy
  add or a subgroup-leader write still loses mass (probe 2026-12-10); dims are multiples of 8, so a grid is whole
  words.
- `PROPAGATE_SLOTS` names in the parity test become `depositWords`, `traceWords`; slot numbers unchanged.

**Tests:**
- [x] `linked propagate binds deposit and trace only as atomic words`: import `propagate.wesl?static`; it declares
  `depositWords` and `traceWords` as `array<atomic<u32>>` and contains no `GridElem`. This is the only pre-GPU
  catch for a second binding at slot 0 or 2, which otherwise fails at `createShaderModule` on a device.
- [x] Parity test updated as above.

**Verification (GPU, scratch debug handle from `probe-accum.patch` applied by hand, not committed):**
- [x] Lost trace mass, natural order, frozen: one propagate on a cleared trace against `probeLib.js`'s
  `expectedMass` → |loss| < 0.001% (today 0.13%).
- [x] Lost deposit mass, normal mode at deposit 0.005: one propagate on a cleared deposit side; expected
  Σ over in-grid catalog rows of `10·weight` plus `(runCount − nDataPoints) × 0.005`. Pass at |loss| < 0.01%; if
  not, compare against the same sum accumulated per voxel in row order through `Float16Array` and pass at 0.01%
  of that (f16 rounding, not a race).
- [x] Natural-order propagate timing (runTiming, as Task 0): frozen within 5% of the Task 0 baseline (the
  `atomicLoad` sensing gate; on a miss halt and report), normal recorded.
- [x] A/B, natural order, 800 steps, seed 1: the three T4 runs labelled `exact-d0-s1`, `exact-d005-s1`,
  `exact-frozen-d0-s1`, compared against the same baselines with the same pass rule (T4 lists commands and
  metrics). Normal-mode deposit exactness is the untested part: out of range → halt, report, user rules.
- [x] Confirm the f16 word-clobber hypothesis before T4 documents it: a scratch kernel where threads in different
  workgroups each write one f16 voxel of a shared word non-atomically (load, add, store), on a cleared buffer;
  count lost adds. If nothing is lost, the probe's racy-leader loss had another cause: say so in the report and
  word T4's RENDERER.md line as the observed loss, not the mechanism.
- [x] Do not carry over the patch's `subgroups` feature request (`watchSceneSaga.ts`); nothing here needs it.
- [x] Commit `perf(mcpm): make propagate's grid adds exact with a CAS on the word`.

## T2: Agent sort kernels and their encoder (shader)

`review: yes` · load `wesl-shaders`.

**Files:** create `src/services/gpu/shaders/mcpm/agentSort/{io,key,count,scan,dest,scatter}.wesl`,
`packages/mcpm-workbench/@types/sim/AgentSort.d.ts`,
`packages/mcpm-workbench/src/sim/sort/{createAgentSort,packAgentSortUniforms,agentSortBricksPerAxis}.ts`,
`packages/mcpm-workbench/src/sim/sort/agentSortBrick.constant.ts`,
`packages/mcpm-workbench/tests/src/sim/sort/{agentSortUniforms.parity,agentSortBricksPerAxis}.test.ts`; modify
`packages/mcpm-workbench/tests/src/sim/dispatchSlots.parity.test.ts`.

**Contract (WGSL):**

```wgsl
// agentSort/io.wesl. 32 bytes; the vec3s align to 16.
struct AgentSortUniforms {
  bricksPerAxis: vec3<u32>, // offset 0
  nData: u32,               // offset 12: first sorted row
  brickDims: vec3<u32>,     // offset 16: AGENT_SORT_BRICK
  nRun: u32,                // offset 28: one past the last sorted row
};
@group(0) @binding(0) var<uniform> sortInfo: AgentSortUniforms;
@group(1) @binding(0) var<storage, read_write> posX: array<f32>;
@group(1) @binding(1) var<storage, read_write> posY: array<f32>;
@group(1) @binding(2) var<storage, read_write> posZ: array<f32>;
@group(1) @binding(3) var<storage, read_write> bucketCounts: array<atomic<u32>>; // count pass
@group(1) @binding(3) var<storage, read_write> bucketOffsets: array<u32>;        // scan, dest: same buffer
@group(1) @binding(4) var<storage, read_write> sortDest: array<u32>;             // rank, then destination row
@group(1) @binding(5) var<storage, read_write> blockSums: array<u32>;
@group(1) @binding(6) var<storage, read_write> lane: array<f32>;
@group(1) @binding(7) var<storage, read_write> laneScratch: array<f32>;

// agentSort/key.wesl
fn brickKey(row: u32) -> u32; // raster index bz*nx*ny + by*nx + bx of floor(pos)/brickDims, each clamped to [0, n−1]
```

| Pass (pipeline label) | Slots | Per row `r` in `[nData, nRun)` / per bucket |
|---|---|---|
| count (`mcpm-agent-sort-count`) | 0,1,2,3,4 | `sortDest[r] = atomicAdd(&bucketCounts[brickKey(r)], 1)` |
| scan (`mcpm-agent-sort-scan-*`) | 3,5 | exclusive prefix sum of the buckets in place; any bucket count |
| dest (`mcpm-agent-sort-dest`) | 0,1,2,3,4 | `sortDest[r] = nData + bucketOffsets[brickKey(r)] + sortDest[r]` |
| scatter (`mcpm-agent-sort-scatter`) | 4,6,7 | `laneScratch[sortDest[r]] = lane[r]` |

**Contract (TS):**

```ts
// @types/sim/AgentSort.d.ts
export type AgentSort = {
  /** Re-sorts rows [nDataPoints, runCount) into raster brick order; rows outside the range stay put. */
  encode(encoder: GPUCommandEncoder): void;
  destroy(): void; // its uniform and block-sum buffers only
};
// src/sim/sort/createAgentSort.ts
export function createAgentSort(opts: {
  readonly device: GPUDevice;
  readonly buffers: GridBuffers; // reads agent lanes via AGENT_LANES, sortDest, laneScratch, bucketCounts
  readonly box: GridBox;
  readonly nDataPoints: number;
  readonly runCount: number;
}): AgentSort;
// src/sim/sort/agentSortBrick.constant.ts
export const AGENT_SORT_BRICK: Vec3; // [32, 4, 4]
// src/sim/sort/agentSortBricksPerAxis.ts
export function agentSortBricksPerAxis(dims: Vec3): Vec3; // ceil(dims / AGENT_SORT_BRICK) per axis
// src/sim/sort/packAgentSortUniforms.ts
export function packAgentSortUniforms(bricksPerAxis: Vec3, nData: number, nRun: number): ArrayBuffer;
// createAgentSort.ts, exported for the slot parity test (as PROPAGATE_SLOTS is)
export const AGENT_SORT_SLOTS: { readonly count: readonly number[]; readonly scan: readonly number[];
  readonly dest: readonly number[]; readonly scatter: readonly number[] }; // [0,1,2,3,4] [3,5] [0,1,2,3,4] [4,6,7]
```

**Behaviour:**
- `encode` order: `clearBuffer(bucketCounts)` → one compute pass (count, scan levels, dest, scatter of lane 0)
  → `copyBufferToBuffer(laneScratch → lane 0)` over bytes `[nData·4, nRun·4)` → scatter + copy for lanes 1–5, in
  `AGENT_LANES` order. Copies sit between passes.
- Explicit bind-group layouts, never `'auto'` (`createMcpmHarness.ts:5-7`). The uniform is written once at
  creation: box, `nDataPoints` and `runCount` are fixed for a harness's life.
- Row dispatches cover `nRun − nData` invocations, 256 per workgroup, on a 2D grid when the group count passes
  65,535. The scan's block dispatches spill the same way: a thin f16 box (x = 8) at a 4 GiB limit reaches 2²⁴
  buckets, 65,536 level-0 blocks, so no bucket count the budget admits hits the dispatch limit.
- Each kernel file links only the io declarations it reaches, so slot 3's two views never meet.

**Tests:**
- [x] `agentSortUniforms.parity`: offsets of `AgentSortUniforms` parsed from `agentSort/io.wesl` match the bytes
  `packAgentSortUniforms` writes (pattern: `mcpmUniforms.parity.test.ts`).
- [x] Slot parity: each pass's TS slot list matches `agentSort/io.wesl` by name (pattern:
  `dispatchSlots.parity.test.ts`).
- [x] `agentSortBricksPerAxis rounds partial bricks up`: [712, 1200, 728] → [23, 300, 182].
- [x] `npm test -- sort dispatchSlots`; `npm run typecheck:fast`.
- [x] Commit `perf(mcpm): agent counting sort into raster brick order`. Not yet wired; T3 verifies it on the GPU.

## T3: Wire the sort into the step

`review: yes`.

**Files:** modify `packages/mcpm-workbench/@types/sim/memory/SimBufferKey.d.ts`,
`packages/mcpm-workbench/src/sim/memory/simBufferBytes.ts`, `packages/mcpm-workbench/@types/sim/GridBuffers.d.ts`,
`packages/mcpm-workbench/src/sim/createMcpmHarness.ts`, `packages/mcpm-workbench/@types/sim/McpmHarness.d.ts`
(doc of `step`/`reset` only); create `packages/mcpm-workbench/src/sim/sort/agentSortInterval.constant.ts`; modify
`tests/src/sim/memory/{estimateBoxGpuBytes,planGridBudget}.test.ts`.

**Contract:**

```ts
// SimBufferKey gains: 'sortDest' | 'laneScratch' | 'bucketCounts'
//   sortDest, laneScratch: (pointCount + agentCount) × 4 bytes; bucketCounts: product(agentSortBricksPerAxis(dims)) × 4
// GridBuffers gains: readonly sortDest, laneScratch, bucketCounts: GPUBuffer
export const AGENT_SORT_INTERVAL = 16; // steps between sorts
```

**Behaviour:**
- The harness builds one `AgentSort` with `runCount = propagateRunCount(nDataPoints + agentCount)`.
- `step()` encodes `agentSort.encode(encoder)` before `encodeStep` when `iteration % AGENT_SORT_INTERVAL === 0`,
  in both modes. `warmUpDeposit` never sorts. `reset` and a new harness start at `iteration = 0`, so their first
  step sorts. `dispose` destroys the sort.
- No store, saga or UI change.

**Tests:**
- [x] Update the hand-computed totals for the three new rows (2 × 41.3 + 5.0 = 87.6 MB at the anchor box). No new test.

**Verification (GPU, scratch debug handle, not committed):**
- [x] Sort check after one sort at the anchor box: rows `[0, nDataPoints)` and `[runCount, items)` bitwise
  unchanged in all six lanes; the multiset of `(x, y, z, phi, theta, weight)` tuples in the range unchanged
  (sort by x then compare); `brickKey` non-decreasing over the range.
- [x] Same check after `reset`, after a warm-up then 16 frozen steps, and after a box rebuild.
- [x] Lost trace mass after a sort, frozen: |loss| < 0.001% (racy sorted was 17–30%).
- [x] Commit `perf(mcpm): sort the agents every 16 steps`.

## T4: Measure, tune and document

No product code beyond the interval constant and the docs below.

**Timing** (runTiming, as Task 0, labels `sort-normal` / `sort-frozen`):
- [x] Per-pass GPU ms. Targets from the probes: frozen propagate ≤ ~5.5 ms median over a 16-step window (4.65–5.3
  sorted with CAS, ~5 after 16 replays); a full sort ≤ ~10 ms. Record normal-mode propagate (deposit CAS, untested).
- [x] Steps/s normal and frozen against Task 0. A frozen gain under 1.5× is neutral evidence: halt, report.
- [x] Interval: rerun frozen with `AGENT_SORT_INTERVAL = 24`; keep whichever gives the lower
  `(propagate × interval + sort) / interval`. Commit the constant only if it changes.

**A/B** (800 steps, seed 1; driver `.claude/desk/mcpm-ab-scripts/runDepositAb.ts <outDir> <label> <deposit> <seed> [steps] [frozen]`):
- [x] `npx tsx .claude/desk/mcpm-ab-scripts/runDepositAb.ts $S/ab/out sort-d0-s1 0 1 800`
- [x] `npx tsx .claude/desk/mcpm-ab-scripts/runDepositAb.ts $S/ab/out sort-d005-s1 0.005 1 800`
- [x] `npx tsx .claude/desk/mcpm-ab-scripts/runDepositAb.ts $S/ab/out sort-frozen-d0-s1 0 1 800 frozen`
- [x] Compare each against its baseline the way `.claude/desk/mcpm-ab-scripts/compareAll.sh` does
  (`packages/mcpm-workbench/validate/compareTraceCubes.ts --dims 712,1200,728 --points <SDSS .bin>` plus
  `blockCompare.mts`): `sort-d0-s1` vs `blurA-d0-s1`, `sort-d005-s1` vs `blurA-d005-s1`, `sort-frozen-d0-s1` vs
  `blurA-frozen-d0-s1`. Also each `sort-*` against its `exact-*` from T1: that pair isolates the sort's own
  effect and must sit within the seed floor with mass within ±0.1%.
- [x] Pass: total trace mass +0.13% ± 0.1%; meanLogTraceAtPoints, TV 3 Mpc, TV 12 Mpc, Pearson log density
  6 Mpc, log-histogram TV and empty-space density each within the seed floor (`cmp-d0-s1-vs-d0-s2.json`,
  `cmp-d005-s1-vs-d005-s2.json`, `block-*-vs-*-s2.json`; table in `mcpm-optimization-notes.md`, "Deposit A/B").
  Any miss halts landing; the user rules.
- [x] Lost mass 0.000% (both modes) restated from T1/T3 in the report.

**f32 fallback** (no f32 device here):
- [x] Scratch-only: force `element = 'f32'` in the harness at a 64×64×56 box, 100k agents; lost trace and deposit
  mass < 0.001%, 50 steps render. Revert.

**Docs:**
- [x] `docs/RENDERER.md` landmines, one line stating the observed loss (the f16 word-clobber mechanism was refuted on
  this device): racy non-atomic grid adds lose updates, about 0.4–0.6% of normal-mode mass and 17–30% of trace mass
  once the agents are sorted; propagate's adds go through a u32 CAS (`mcpm/gridWords.wesl`); decay is a pure gather
  and needs no atomics.
- [x] `docs/research/mcpm-trace-mass-offset.md`: one dated line, the racy adds cost about 0.4–0.6% of mass (normal, d0, against exact); the 9.28× offset is unaffected.
- [x] `docs/backlog/2026-11-25-mcpm-workbench-sliced-sim-step.md`: one dated line with the new per-pass numbers,
  and that a propagate slice by row range must not straddle a sort.
- [x] `.claude/desk/mcpm-optimization-notes.md`: the T4 numbers under a RESULT bullet.
- [x] Commit `docs(mcpm): record the agent sort's numbers and the f16 word landmine`.

## Definition of Done

**Deliverables:**
- `mcpm/gridWords.wesl` with `loadDepositWord`, `addDepositWord`, `addTraceWord` and `GRID_ELEM_PACKED`;
  `depositWords`/`traceWords` in io.wesl; `addDeposit`/`addTrace` gone from grid.wesl.
- `mcpm/agentSort/` kernels; `createAgentSort`, `AgentSort`, `AGENT_SORT_BRICK`, `AGENT_SORT_INTERVAL`.
- `propagateRunCount`, `AGENT_LANES`, `simBufferBytes` + `SimBufferKey`/`SimBufferBytes`; `densities` sized to
  catalog rows; its backlog line deleted.

**Observable behaviours (manual smoke on :5500, anchor box):**
- Frozen: warm-up progress, then steps/s at least 1.5× Task 0's ~7.6; the trace grows filaments as before.
- Normal at deposit 0 and 0.005: runs, steps/s recorded; slab view indistinguishable from the baseline.
- Reset mid-run, box resize (rebuild), and parameter edit (warm-up restart) each keep stepping with no console
  error.
- GPU bar: total +48 MB at the anchor box against Task 0.

**Evidence in the PR text:** Task 0 vs T4 per-pass table, steps/s, interval verdict, A/B table vs seed floor,
lost-mass numbers (trace frozen, trace + deposit normal, f32).

**Deferred (out of scope):**
- Subgroup scan before the CAS (needs the `subgroups` feature; only for clumping, +0 to −0.5 ms in the probe).
- A bricked grid layout (proposal C): sorted reads cost 2.5 ms, not needed.
- An id lane for bitwise-reproducible seeds (ruling 3).
- Slicing a step over frames (backlog item stays, with T4's note).
- Throttling raymarch redraws while the sim runs: landing separately (draws/sec slider), not part of this plan.
