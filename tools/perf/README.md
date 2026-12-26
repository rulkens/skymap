# Perf harness — headless GPU-timing measurement

`npm run perf` drives headless Chromium against a running dev server, flies the camera to fixed
scenario poses, and reports **per-render-pass GPU timings** (GPUQuerySet timestamp queries) plus a
per-frame TOTAL and its implied fps ceiling. It exists to replace "this feels slow" with numbers:
what does each pass cost, is a pass fragment- or vertex-bound, what does a catalog tier cost.

## Prerequisites

1. **A running dev server** — the harness does not start one. In the main checkout `npm run dev`
   serves on `http://localhost:5173`. **In a worktree, Vite auto-increments the port** (5174,
   5175, …) when 5173 is taken — read the `Local:` line your `npm run dev` printed and pass it:

   ```bash
   npm run perf -- --url http://localhost:5174
   ```

   Without `--url` the harness assumes 5173 — which in a worktree may be a _different branch's_
   server. If your numbers make no sense, check which server you actually measured. The harness
   also prints a warning on stderr when the server reports a different checkout than the one the
   tool runs from.

2. **WebGPU `timestamp-query`** — present on Chrome/Metal (macOS dev machines). If the adapter
   lacks it the hook rejects loudly rather than returning zeros.

## Usage

```bash
npm run perf                                        # every scenario, 30 frames, dpr 2
npm run perf -- --scenario solar-system --frames 60 # one scenario (repeatable flag)
npm run perf -- --tier large                        # measure at a specific catalog tier
npm run perf -- --compare-tiers                     # each scenario at small/medium/large
npm run perf -- --sweep                             # fragment/vertex-bound classifier
npm run -s perf -- --json > perf.json               # machine-readable (note npm run -s!)
```

Flags: `--scenario <name>` (repeatable filter), `--frames N`, `--dpr 1|2`, `--url <base>`,
`--tier small|medium|large`, `--compare-tiers`, `--sweep`, `--json`. `--compare-tiers` conflicts
with `--tier` and `--sweep`.

**`--json` needs `npm run -s`** — without `-s`, npm's `> cosmomap@… perf` banner pollutes stdout.
Progress goes to stderr in both modes, so stdout is pure JSON.

## Reading the report

- **TOTAL (merged, production)** — the real number: median of per-frame pass-time sums under the
  production (merged) encode strategy, with its fps ceiling (GPU passes only; excludes
  CPU/present/vsync). The SUMMARY block at the bottom repeats the verdict in prose.
- **MERGED** — one row per render-step group (`hdr·NEAR0`, `swap·COSMO`, …), production pass
  shape. This section is the truth for "what does the frame spend".
- **PER-LAYER** — per-layer attribution from a second run under the `perLayerTimed` strategy.
  Each row **includes a fixed per-pass overhead** (~1–3 ms on M-series: one full-viewport DRAM
  round-trip per extra pass), so rows do NOT sum to the merged total and big-looking layers may
  be cheap. Never quote these numbers as real costs.
- **EST. PER-PASS FLOOR** — the harness's estimate of that shared overhead per group, and each
  layer's floor-subtracted "real" cost. This is the section that answers "is layer X actually
  expensive or just carrying pass overhead". (Historical example: orbit-trails/body-glints read
  3–4 ms per-layer but are ~1 ms real.)
- **Heat colors** — per-cell: dim < 0.3 ms (noise), green < 2, orange 2–5, red > 5. Share bars
  show each row's slice of its section.
- **`--sweep`** — measures each pass at four viewport scales and fits a log-log
  time-vs-pixel-count exponent: ≈1 → fragment/fill-bound (resolution scaling helps), ≈0 →
  vertex/CPU-bound (it won't). WebGPU has no pipeline-statistics queries; this perturbation fit
  is the honest classifier.
- **`--compare-tiers`** — a `pass × small/medium/large` table, fresh browser context per tier,
  `—` where a tier excludes a source.
- **MEMORY** — measure-only, not part of the timing verdict: the GPU-memory ledger's total
  (`trackGpuMemory.ts`, wraps every `createBuffer`/`createTexture`) plus JS heap (Chrome only —
  needs `--enable-precise-memory-info`, which `launchChromium` always passes), then the top 10 GPU
  owners by resident bytes. `gc'd` counts objects reclaimed by GC without an explicit `destroy()` —
  the leak signal.

## Scenarios

Poses live in `tools/perf/perfScenarios.ts` — regimes from `earth-surface` to
`full-survey`, captured from real flights (the two `dust-*` poses are computed from galactic l, b). Each scenario's `framed` is a camera **arm**: the
world arm via `absoluteArm({ target, yaw, pitch, distance })`, or a body/site arm as its own
literal. Keep poses stable — the value of the harness is comparing runs across commits, which
dies if the poses drift.

A scenario may also set `hash` (a hash body the page boots with, e.g. `layers=interstellarDust`)
and `actions` (store actions dispatched after boot, for settings no link carries, such as the v2
Milky Way renderer). `perf` and `perf:cpu` both apply them through `bootPerfScenario`.

Two ways to author one:

- **From the `l` (logState) key** — fly there, press `l`, copy the dumped target/yaw/pitch/
  distance into `absoluteArm(...)`. World arm only; `fovYRad` in the dump is the 60° default and
  not part of a pose.
- **From a share URL** — copy a `#pose=…` value and run it through `decodeFramedPose`
  (`src/utils/url/decodeFramedPose.ts`); paste the decoded OBJECT, not the string, so the
  scenario reads as coordinates rather than an opaque blob. This is the route for a body- or
  site-arm vantage (`mars-jezero-146km` came from one), which no logState dump spells.

A body- or site-arm scenario is parented to its body, so it frames the same ground whatever the
sim clock reads — the harness sets no time and none is needed.

## CPU frame cost (`npm run perf:cpu`)

The GPU harness above is blind to **main-thread** cost: it times render passes, not the JS that
fills them. `npm run perf:cpu` boots the same `?perf` page, sets each scenario's pose, and
prints main-thread ms per frame row (`plan:` / `compute:` / `draw:` / `labels:`) as the mean over the sampled frames.

```bash
npm run perf:cpu -- --url http://localhost:5174 --scenario star-field
```

Flags: `--url` (default :5173), `--scenario` (repeatable; default all), `--frames` (default 120),
every row prints, slowest first. The clock ticks in 0.1 ms steps, so only a mean over many
frames resolves a row below that.

`--scrub <clipId>` (repeatable) prices a clip-studio scrub instead of the poses: it starts the
registry clip as `#clip=` does, pauses it, and seeks to a new t every frame across its length, so
every frame is a jump. The `clip:tick` row is the clip player's share (the seed, the scene fold);
above 1 ms mean on a dev box is the clip studio's landing gate.
Headless Chromium on a dev box runs the same JS several times faster than a phone.

## Gotchas

- **504 "Outdated Optimize Dep" → boot timeout.** A long-running Vite server whose dependency
  graph changed underneath it (branch switch, new imports) serves 504s to the headless page; the
  base hook never installs and the harness times out waiting for `__cosmomap`. Fix: restart the
  dev server. Diagnose with `.superpowers/sdd/probeBoot.ts`-style console dumping if in doubt.
- **The harness measures whatever the server serves.** After editing renderer/shader code, make
  sure the dev server picked it up (HMR or restart) before trusting a comparison run.
- **Run-to-run noise** is ~0.5 ms on medians at 30 frames; use more `--frames` for finer deltas.

## Architecture (for extending)

The browser side is `window.__cosmomapPerf` (`src/state/perf/installPerfHook.ts`, gated behind
`?perf`; boot waits on the always-on `window.__cosmomap`), a deliberately tiny seam: `setPose`, `setStrategy`, `collectTimings`, `collectCpu`,
`setTier`, `getTier`, `slotGroups`, `memory`. The Node side (`tools/perf/measurePerf.ts`) may import
Playwright, `tools/utils/*`, and **type-only** `src/@types/*` — never renderer/shader/
frameProgram modules. Formatters are pure `(report, palette)` functions in `tools/utils/perf/`
with injected ANSI palettes (`--json`/piped output stays plain); the pure pieces are all
unit-tested, the CDP wiring is verified live.
