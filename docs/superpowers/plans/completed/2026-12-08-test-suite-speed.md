# Test-suite speed

Spec: [`docs/audits/2026-12-08-test-suite-speed.md`](../../../audits/2026-12-08-test-suite-speed.md) (findings, rulings, wave 2 option A).
Goal: `npm test` under 60 s on the dev Mac, and the CI test step under 60 s, with no loss of real coverage.

Four PRs, one per wave, each on its own branch off `main`, run in parallel. Their file sets don't overlap. The `noStoredRegimeFlag` checker fix moved from wave 3 to wave 4 because it's the same file. Perf gate: none, since no render code changes. One full-suite timing, after all four have landed.

## Wave 1: module cache and CI shards (PR 1)

### Task 1.1: persistent module cache

**Files:** `vitest.config.ts`, `tools/utils/vite/weslStaticPlugin.ts`

- [x] Set `experimental: { fsModuleCache: true }` in `vitest.config.ts`. The cache lives at the default `node_modules/.experimental-vitest-cache`.
- [x] **Landmine:** the cache keys a module on its own source. A `.wesl` entry whose linked output pulls in `shaders/lib/*.wesl` would serve a stale link after a lib edit. Have `weslStaticPlugin` register `configureVitest(ctx) → ctx.experimental_defineCacheKeyGenerator(...)` so `.wesl` ids are keyed on the content of every file the link reads, or opted out of the cache. Check in vitest's source what a `false` return does before relying on it.
- [x] Check once by hand: run a shader-loading test, edit a lib `.wesl` file the test's shader imports, run it again, and confirm the transformed output changed. Revert the edit. No committed test: this is vitest's own cache contract.

### Task 1.2: CI in shards with a restored cache

**Files:** `.github/workflows/ci.yml`

Shape:

| Job | Runs |
|---|---|
| `checks` | install, TS 6 gate, typecheck, lint, desktop typecheck and tests, site build, links, structure, repeats, **site modes** (task 1.3) |
| `test (1..4)` | matrix `shard: [1, 2, 3, 4]`: install, restore the cache, `npm test -- --shard=${{ matrix.shard }}/4`, save the cache |
| `cloud-bake-rs` | unchanged |

- [x] Cache step: `actions/cache` on `node_modules/.experimental-vitest-cache`. The key carries `runner.os`, the shard and `github.sha`, with restore-keys falling back on the same shard, then any shard. A unique key per run avoids the save collision on an existing key.
- [x] Branch protection may name the old job (`typecheck · test · format`). List the new job names in the PR body so the owner can update the required checks.

### Task 1.3: the site-mode builds leave `npm test`

**Files:** `vitest.config.ts`, `vitest.site.config.ts` (new), `package.json`, `tests/packages/website/siteMode.test.ts`, `.github/workflows/ci.yml`

- [x] `vitest.config.ts` excludes `tests/packages/website/siteMode.test.ts`. The new `vitest.site.config.ts` includes only that file.
- [x] `package.json`: `"site:modes": "vitest run --config vitest.site.config.ts"`. The `checks` job runs it after `site:repeats`.
- [x] Update the test's header comment: it runs under `npm run site:modes` because it builds the site twice (~20 s).

## Wave 2: kinds without the app (PR 2)

### Task 2.1: `APP_SELECTION_KINDS`

**Files:** `src/compositions/appSelectionKinds.ts` (new), `tests/compositions/appSelectionKinds.test.ts` (new), `tests/support/installAppSelectionKinds.ts`

**Contract:** `export const APP_SELECTION_KINDS: readonly SelectionKind[]`. Use the element type `layerSelectionKinds` returns (`src/utils/layer/layerSelectionKinds.ts`). The list concatenates the 13 `src/layers/<layer>/selection/kinds.ts` exports in `APP_COMPOSITION.layers` order. It imports only those modules, never a `layer.ts`.

- [x] Test `APP_SELECTION_KINDS is the app composition's kinds, in order`: `expect(APP_SELECTION_KINDS).toEqual(layerSelectionKinds(APP_COMPOSITION.layers))`. This test is the one that pays for loading the app.
- [x] `installAppSelectionKinds()` installs `APP_SELECTION_KINDS`. Its doc line names the pin test.
- [x] Check with `DEBUG_IMPORTS`, or the per-file module count in `vitest --reporter=verbose` against one user of the helper (e.g. a `tests/state/selection/*` file), that the test file no longer loads `src/compositions/app.ts`.

### Task 2.2: components get their Layers from the container

**Files:** `src/components/InfoCard/InfoCard.tsx`, `src/components/DebugPanel/DebugPanel.tsx`, `src/components/SettingsPanel/SettingsSections.tsx`, their containers (`src/components/containers/InfoCardContainer.tsx`, `DebugPanelContainer.tsx`, and whoever renders `SettingsSections`), and the tests that mount the three components directly (`tests/components/InfoCard/*.test.ts*`, `tests/layers/milkyWay/ui/InfoCard.milkyWay.test.ts`, `tests/components/DebugPanel/DebugPanel.test.ts`)

Load the `create-component` skill before editing.

**Contract:** each component takes `layers: readonly Layer<string, unknown>[]` as a prop, and no file under `src/components/` other than a container imports `compositions/app`. `InfoCard` builds `detailCardTable(layers)` in a `useMemo` (today it's a module constant, `InfoCard.tsx:24`). `DebugPanel` and `SettingsSections` pass `layers` to `layerUiContents` / `layerUiEntries`.

- [x] Containers pass `APP_COMPOSITION.layers`.
- [x] Direct component tests pass only the Layers they drive (e.g. `[milkyWayLayer]`, `[zoneOfAvoidanceLayer]`). No new tests: this is plumbing.

## Wave 3: long poles (PR 3)

### Task 3.1: refactor CLI validates before it opens the engine

**Files:** `tools/refactor/refactor.ts` (`main` at `:340`, `openEngine` at `:356`), `tests/tools/refactor/cliArguments.test.ts`

- [x] Move argument validation (missing arguments, a property address on a symbol row, a file that does not exist) ahead of `openEngine`. This is a UX fix too: a typo now fails in under a second.
- [x] Export the validation as a function the test calls in-process. Keep the four existing test names and assertions on stderr text and exit code.
- [x] Keep one spawn: `the CLI exits 1 with the subcommand's usage on missing arguments`, so bin → `main` wiring stays covered.

### Task 3.2: move-files CLI in-process

**Files:** `packages/move-files/tests/cli.test.ts`, `packages/move-files/src/**` (only if `main` needs an injectable argv, stdout and exit)

- [x] Replace the 14 `tsx` spawns with direct calls to the CLI's `main(argv)`, capturing output and the exit code. Keep one spawn smoke test for the bin entry.

### Task 3.3: transport back-off injected

**Files:** `src/services/remote/createLocalTransport.ts` (or wherever the reconnect delay is fixed), `tests/services/remote/createLocalTransport.test.ts`

- [x] Run the reconnect tests on `vi.useFakeTimers()`, advancing past the back-off, or inject the delay if real sockets need real timers. No socket behaviour changes. The file should finish under 1 s.

### Task 3.4: smaller texture fixtures

**Files:** `tests/tools/textures/fitSunField.test.ts`, `tests/tools/textures/colourMatchedImagerySource.test.ts`, their fixture builders

- [x] Shrink the synthetic images until each file runs under 0.5 s, while every assertion still holds with its tolerance unchanged. If an assertion only holds at full size, keep that one case at full size and say why in one comment line.

## Wave 4: one `it` per rule (PR 4)

### Task 4.1: collapse the sweeps

**Files:** `tests/conventions/noJsImportSpecifiers.test.ts`, `noInlineTypes.test.ts`, `typeFilesAreDeclarations.test.ts`, `oneSymbolPerFile.test.ts`, `filenameMatchesExport.test.ts`, `tests/services/engine/camera/oneTagReader.test.ts`, `oneMpcSeam.test.ts`, `noStoredRegimeFlag.test.ts`, and the `siteShots` sweep (find it with `grep -rl siteShots tests`)

**Contract:** each rule is one `it` that gathers every offender and asserts `expect(offenders).toEqual([])`. The failure message then lists every file and line at once. Allow-lists and ratchet counts stay exactly as they are.

- [x] Before collapsing each file, break one swept file on purpose and check the collapsed test fails with that file in the message. Revert.

### Task 4.2: `noStoredRegimeFlag` without the type checker

**Files:** `tests/services/engine/camera/noStoredRegimeFlag.test.ts`

- [x] Replace the checker-resolving ts-morph `Project` with a syntactic check over the same pre-filtered files: the same flags and the same allow-list. If one case really needs type information, keep a checker only for the files that hit the syntactic pre-filter. Target: under 1 s, down from 9 s.

## Definition of Done

- PR 1: `vitest.site.config.ts`, the `site:modes` script, CI jobs `checks` + `test (1..4)`, and the cache restored on the second CI run (the log shows a cache hit).
- PR 2: `APP_SELECTION_KINDS` and its pin test. No test that uses `installAppSelectionKinds` loads `compositions/app.ts`, and no component outside `containers/` imports it.
- PR 3: `cliArguments`, `move-files/cli`, `createLocalTransport`, `fitSunField` and `colourMatchedImagerySource` each run under 1 s, with one spawn smoke test per CLI.
- PR 4: the nine sweeps report one test per rule, so the suite's test count drops by ~26k; `noStoredRegimeFlag` runs under 1 s.
- After all four land: one full run on the Mac (target < 60 s) and the CI test jobs (slowest shard's test step < 60 s), recorded in the audit doc.
- Out of scope: the 17 composition tests that load the app on purpose, the `appBodies` dependency of `src/data/bodies/*`, and console noise in the log.

Closed 2026-12-09: the Mac stays at ~100 s and three CI shards at 61–68 s, both accepted; numbers in the audit's Results.
