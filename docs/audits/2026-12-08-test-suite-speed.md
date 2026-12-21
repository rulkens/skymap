# Test-suite speed audit — 2026-12-08

Goal: `npm test` under 60 s on the dev Mac (10 cores) with no loss of real coverage.
Baseline: one full run on `main` @ `d6f983b3d`, with a diagnostic reporter that records per-file module counts and import time. Other runs on that afternoon's loaded machine were used only for ratios.

## Where the time goes

| | |
|---|---|
| Wall | **100–120 s** |
| Files / tests | 2,186 / 38,903 |
| CPU summed over workers | transform 164 s · **import 484 s** · tests 148 s · setup 31 s · env 33 s |

Test bodies are 17% of the work. **Loading modules is 75%.**

### Finding 1: 73 files that boot the whole app account for 45% of all import time

Import time by how many modules a test file loads (scaled to the quiet run):

| Modules loaded | Files | Import CPU |
|---|---|---|
| ≥ 1,600 (reaches `src/compositions/app.ts`) | **73** | **219 s** |
| 800–1,600 | 54 | 65 s |
| 400–800 | 164 | 82 s |
| < 400 | 1,895 | 118 s |

Every one of the 73 reaches `APP_COMPOSITION`: every Layer, its renderers, its pipelines, ~2,400 modules. Importing it costs ~1 s in a warm worker and 2–5 s under full parallel load. The routes, from the per-file import data:

- **`tests/support/installAppSelectionKinds.ts`** (50 files). It needs only the kinds, and those already live in light `src/layers/<layer>/selection/kinds.ts` modules (1–84 modules each). The helper reads them through `APP_COMPOSITION.layers`, though, which loads every `layer.ts`, every `create.ts` and every renderer.
- **Components that import the composition root** (5 files): `InfoCard.tsx` (`detailCardTable(APP_COMPOSITION.layers)`) and `DebugPanel.tsx` (`layerUiContents(APP_COMPOSITION.layers, 'debug')`). `SettingsSections.tsx` does the same but no test reached it.
- **Tests of the composition itself** (17 files: `tests/compositions/*`, the switch-row selectors, `frameOrderBoot`, `startLoop`, …). That's a real dependency, so not a target.
- ~~`createTestStore` → `rootSaga`~~: wrong in the first draft. The store reaches no composition root; the 3 store tests that load it get there through one of the routes above.

Lighter, but broad: eight `src/data/bodies/*` modules import `compositions/appBodies`, so **~480 test files** load every Layer's body-row tables. `bodyBodyRows.ts` alone costs 36 ms × 528 files = 19 CPU-s. This is a real domain dependency (positions need the table), so it is not a target.

### Finding 2: six files account for 55 s of test-body time

| File | Body time | Why |
|---|---|---|
| `tests/packages/website/siteMode.test.ts` | **20 s** (CI 42 s) | two full `astro build`s, preview and live; CI builds the site a third time in its own step |
| `tests/tools/refactor/cliArguments.test.ts` | **23 s** | 4 × `npx tsx` spawns; the CLI opens the ts-morph engine **before** it validates arguments |
| `packages/move-files/tests/cli.test.ts` | 11 s | 14 × `tsx` spawns |
| `tests/services/engine/camera/noStoredRegimeFlag.test.ts` | 9 s | a ts-morph project **with the type checker** over the pre-filtered files |
| `tests/services/remote/createLocalTransport.test.ts` | 5 s | real sockets and real reconnect back-off waits |
| `tests/tools/utils/refactor/loadRefactorProject.test.ts` | 3.7 s | loads a real ts-morph project |
| `tests/tools/textures/fitSunField.test.ts` + `colourMatchedImagerySource.test.ts` | 4.9 s | image fits at full size |

### Finding 3: 67% of the "tests" are one `it` per swept file

Nine sweep files emit **26,153** of the 38,903 tests (`noJsImportSpecifiers` 7,339, `noInlineTypes` 5,268, `typeFilesAreDeclarations` 3,762, `oneTagReader` 3,499, `oneMpcSeam` 2,058, `noStoredRegimeFlag` 2,040, …). They are cheap (~10 CPU-s in total), but the reporter handles 26k events, and the count hides how big the real suite is. One `it` per rule that lists every offender keeps the same guarantee and gives a better failure message.

### Finding 4: config levers (measured on the loaded machine, so ratios only)

| Lever | Result | Verdict |
|---|---|---|
| `experimental.fsModuleCache` | transform 219 → 57 CPU-s on the warm run | **take**: a disk cache keyed on content; CI can restore it with `actions/cache` |
| `pool: 'threads'` | no gain; breaks 4 native-module scene-recon files | drop |
| `pool: 'vmForks'` | ±0; 5 files fail | drop |
| `isolate: false` | −10%; 400 files fail on leaked module state | drop |

### Finding 5: CI (run 47969654482, main @ #1212)

| | |
|---|---|
| Job wall | 8 m 01 s: install 45 s · typecheck 44 s · lint 56 s · **tests 5 m 07 s** · desktop + site 17 s |
| Vitest | 306 s wall; transform 73 · import 339 · tests 212 · setup 32 · env 46 CPU-s |
| Runner | `ubuntu-latest`, 4 vCPU, so vitest runs 3 workers (701 CPU-s ÷ 306 s ≈ 2.3 busy) |

- Same shape as local: import is half the CPU, and the same long poles lead (siteMode 42 s, cliArguments 21 s, move-files CLI 15 s, noStoredRegimeFlag 8 s).
- The first minute finishes only 71 files: each worker transforms the app graph cold. Transform is 73 CPU-s with no cache, so a restored `fsModuleCache` pays off here too.
- Under 60 s on 3 workers would take the suite below ~180 CPU-s, which waves 1–4 don't reach. **The CI lever is sharding**: the repo is public, so parallel standard runners are free. `vitest --shard=i/4` over four jobs, with typecheck and lint in a fifth, puts the slowest job at roughly install 45 s + tests ~80 s (after waves 1–3: ~45 s).
- 214 `stdout |` and 59 `stderr |` blocks of test console output (e.g. `[loading] test load-started` from `AssetSlot.test.ts`) pad the log. That's noise, not time.

## Plan (estimated savings in CPU-s; ~10 CPU-s ≈ 1 s wall)

| Wave | Change | Saves |
|---|---|---|
| 1 | `fsModuleCache` on, a CI cache step, the suite in 4 shards, siteMode's builds moved to the checks job | ~120 (warm runs) + CI wall ÷ 4 |
| 2 | Cut the 55 app-booting files that need only kinds or one Layer (option A) | ~160 |
| 3 | Long poles: validate refactor-CLI arguments before opening the engine (a real UX bug too) and test them in-process; call move-files' `main` in-process; resolve `noStoredRegimeFlag` without the checker; inject the transport back-off; shrink the texture fixtures | ~50 |
| 4 | Collapse the sweeps to one `it` per rule | ~8, −26k tests |

860 → ~510 CPU-s puts the wall at **~50–60 s**. Waves 1–3 are all needed; wave 2 carries most of it.

### Rulings (2026-12-08)

All four waves, option A, the CI test step under 60 s as well (so sharding is in), one PR per wave. Ground preparation: none needed. The selection kinds already sit in their own files, so option A only adds the list.

### Wave 2 options

- **A. Selection kinds in their own file per Layer.** `layer.ts` re-exports them; `installAppSelectionKinds` imports a light `APP_SELECTION_KINDS` list next to `app.ts`. A test pins it equal to `layerSelectionKinds(APP_COMPOSITION.layers)`. The composition list exists twice, but that test guards it. The three components get `layers` from the container instead of importing the root.
- **B. Lazy `create`.** `layer.ts` imports `create.ts` dynamically, so importing a Layer costs nothing until boot. One change fixes every route, but `create` becomes async: **a Layer-contract change**.
- **C. Test-side only.** Each of the 51 tests installs only the kinds of the Layers it drives, and container tests stub the heavy children. No src change, but each test carries its own wiring and drifts.

## Results (2026-12-09)

All four waves merged: #1216 (module cache, CI shards, site modes out of `npm test`, `node_modules` cache), #1217 (selection kinds without booting the app), #1218 (in-process CLI tests, injected reconnect delay, smaller texture fixtures), #1219 (one test per convention rule, `noStoredRegimeFlag` mostly syntactic).

### Mac

One run, warm module cache, machine loaded (load average ~10 before, ~50 during).

| Measure | Before | After |
| --- | --- | --- |
| Wall | 100–120 s | 100 s |
| Transform CPU | n/a | 107 s (cold cache: 197 s) |
| Import CPU | 484 s | 455 s |
| Tests CPU | 148 s | 115 s |
| Setup / env CPU | n/a | 53 s / 45 s |
| Tests | 38,903 | 12,786 |
| Files | n/a | 2,189 passed, 2 skipped |

### CI on main, warm caches

| Measure | Before | After |
| --- | --- | --- |
| Whole run | 8 m 01 s | ~2 m 42 s |
| Test step | 5 m 07 s in one job | 40 / 65 / 46 / 42 / 68 / 62 s across 6 shards |
| Install | 47–57 s | 4–6 s (`node_modules` restored); a miss installs in 10–17 s with `--no-audit --no-fund` |
| `site:modes` | 42 s inside the tests | 22 s in the `checks` job |

The slowest job was `typecheck · lint` at 162 s (typecheck 63, lint 80). This PR splits it into two jobs.

### What fell short

- Wave 2 cut import CPU by only ~30 s, not the ~160 s estimated. Most import cost is spread over many mid-size files, not the app boot.
- Transform stays 14–28 s per CI shard even with a warm cache. The cause is not investigated.
- Vitest shards by file, not duration, so shards run 40–68 s.

### Rulings (2026-12-09)

Accept CI shards at 40–68 s. Accept ~100 s on the Mac and close the effort. Split typecheck and lint.
