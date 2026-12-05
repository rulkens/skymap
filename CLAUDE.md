# Skymap — Claude onboarding

Quick orientation for an AI agent picking up work here; it points at the deeper docs.

## Why this exists

Skymap puts the measured universe in anyone's hands: students, teachers, planetarium
audiences, anyone curious. It is built to last, and every change is held to three tests:

- **Can we keep building on it?** Leave each file clearer than you found it, and finish
  what you start: no half-renames, no old and new code left standing side by side.
- **Could a new developer pick it up cold?** If the why isn't in the code, the docs or an
  ADR, the work isn't done.
- **Would a user come back?** A bug a user sees costs more than a feature that ships late,
  so never trade reliability for landing speed.

When you pass quality debt (a stale branch, a flaky test, dead code, an unclear name),
say so and offer to fix it. Don't build around it. The conventions below are how we meet
these tests.

## What this is

A WebGPU 3D galaxy renderer: three real catalogs (SDSS, 2MRS, GLADE) parsed at build time into a custom binary format, loaded in the browser, drawn as instanced point billboards with per-galaxy thumbnail quads on close approach. TS + Vite + React UI shell; raw WebGPU + WGSL renderer.

## Where to look

`src/` and `tools/` are mostly self-describing; the non-obvious pointers:

```
src/@types/  one type per file; deep relative imports, no barrels
src/compositions/  build-time engine compositions (app; reference engines later)
src/layers/  self-contained Layers, colocated (galaxyCatalog shipped in (d)/(e);
             sources/, state/, load/, render/, passes/, present/, sagas/, ui/, @types/)
src/services/engine/galaxyGenerator/  v1/ sprite stars (to be deleted),
                                      v2/ analytic field, shared/ — READMEs in each
src/state/  RTK slices/selectors/sagas per domain; forbids react-redux (see store/)
tools/utils/io/rawDataRegistry.ts  every path into data/raw/ goes through here;
                                   VizieR ReadMes sit beside their files (byte layouts!)
packages/shared/  leaf package of code the app and tool apps both use (math, form components,
                  GPU device, data manifest, design tokens); imported by relative path (ADR 0017)
packages/mcpm-workbench/  the MCPM workbench tool app; its imports from outside itself and
                          packages/shared are a shrink-only list (tests/conventions/mcpmWorkbenchBoundary.test.ts)
docs/BACKLOG.md  ground-truth list of what's next
docs/superpowers/plans/ + specs/  active plans and specs; shipped → */completed/
tests/  Vitest suite — mirrors src/ tree (packages/shared, mcpm-workbench, move-files
        and desktop keep their own, in packages/<name>/tests/)
```

## Project conventions (these override defaults)

- **Comments explain _why_, within a budget**: landmines, units, derivations, cross-file contracts, never _what_; module header ≤ 10 lines, comment lines ≤ half the code lines. Overrides the default no-comments rule, see [`comments.md`](docs/superpowers/conventions/comments.md).
- **`type` aliases, never `interface`**. **No barrels**: deep relative imports, no `index.ts` re-exports.
- **File shape**, in full in [`file-shape.md`](docs/superpowers/conventions/file-shape.md), enforced by `tests/conventions/`. Read it before adding a file:
  - One symbol per file in `utils/` and `@types/`, filename = symbol. Types never inline in implementation files, except a component's own `<Name>Props`.
  - Frame files (`src/services/engine/frame/`) and desktop `main/<module>/` roots export only the symbol they are named for.
  - Website and desktop-page component and hook files hold only themselves: constants to `<Name>.constants.ts`, helpers to `utils/<fn>.ts`.
  - A one-constant file is `<camelCase>.constant.ts` (workbench today).
  - A component that touches the store is split into a props-only component and a `<Name>Container` (workbench today).
  - A component's props type is `<Name>Props`.
- **Dev server stays running**: leave `npm run dev` up, don't kill it. Visual check: `npm run shot -- '<link>' --url <your server>`, look at it, then send shot + deep link as a dash check; the user keeps the verdict. Cloud container: `VITE_DATA_BASE_URL=https://skymap-data.rulkens.com npm run dev` on port 5173, see [`tools/shot/README.md`](tools/shot/README.md).
- **Before starting work**: check `docs/BACKLOG.md` and `docs/superpowers/plans/`; several plans in flight is normal, reuse and don't stomp.
- **Substantial feature → a plan**, not inline code: `docs/superpowers/plans/YYYY-MM-DD-<feature>.md` written per [`plan-style.md`](docs/superpowers/conventions/plan-style.md) (contract code yes, implementation code no; overrides the `writing-plans` skill), executed subagent-driven under [`sdd-execution.md`](docs/superpowers/conventions/sdd-execution.md) with CI as the gate. Remove the matching backlog item in the same change; `/feature-done` gates the DoD and files plan + spec under `*/completed/`.
- **Refactor the ground before building**: spec-sized features run the `refactor-ground` skill (skymap specifics: [`.claude/refactor-ground.md`](.claude/refactor-ground.md)) after brainstorming and **before the spec is written**; the spec carries a "Ground preparation" section. Prep refactors are their own commits, first; separate PR or not is an explicit ask every time.
- **Backlog hygiene**: [`docs/BACKLOG.md`](docs/BACKLOG.md) lists only _unstarted_ work as short index lines (title, readiness tag, one clause, `→ [details]` to `docs/backlog/YYYY-MM-DD-<slug>.md`). Picking an item up deletes line **and** detail file; done items are deleted, never struck through.
- **Test what can break**: "will it ever fail on a real bug nothing else catches?" — [`testing.md`](docs/superpowers/conventions/testing.md). The suite stays green.
- **Fix a bug** → reproduce it as a failing test first.
- **Simplicity over ease**: un-braid concerns that could vary independently ([`simplicity.md`](docs/superpowers/conventions/simplicity.md)). Run `entanglement-radar` over a diff **and over a spec/plan**; a section teaching an "asymmetry", "subtlety" or "special case" is a STOP-and-un-braid signal.
- **Code is liability**: smallest diff wins, deletion beats addition, speculative generality and extra knobs are review findings. Neutral-or-negative evidence **halts** a landing; land or park is the user's ruling. `deletion-audit` runs after fix waves and at `/feature-done` ([`leanness.md`](docs/superpowers/conventions/leanness.md)).
- **Why is this slow?** → measure first with `npm run perf`, then [docs/RENDERER.md](docs/RENDERER.md).
- **Move or rename a file** → `npm run move-files -- <from> <to>` (`--dry` first), never `git mv` + hand-edited imports. Exit 1 means the moves are written: fix each finding, don't re-run. What it does not rewrite (`.astro`, `.mdx`, `.wesl`, path strings): `.claude/skills/refactor/SKILL.md`.
- **Refactors keep the layout**: cross-cutting helpers in `utils/`, rendering subsystems in `services/gpu/`, tests mirroring src.
- **Choices I must make**: with `mcp__claude-dash-ui__ask_user`, put all of them in ONE call (`options`, `recommended`, a `why` of ≤ 15 words; visual checks as `kind: "check"` with the image) and end the turn with one line saying they're in the dash. Don't act on a question the answers list under "Left open".
- **Process progress**: with `mcp__claude-dash-ui__session_progress`, call it when work moves between explore, design, plan, implement, verify, land and done (main session only; carry on if it fails). Send `steps` once, then `{ step, label }` per task; set `doc` to the plan path.

## Reply shape

- **Be concise.** Lead with the outcome, in as few words as carry it. No preamble, no recap of the request, no narration of steps, no closing summary. Say a thing once. Full detail only when I ask.
- Replies longer than ~15 lines open with a `> [!TLDR]` of at most 3 lines: the outcome, not the process.
- Mark what a reader scans for with GitHub alert blockquotes, one idea each. The `>` is required:
  `> [!DONE]` finished and verified · `> [!DECISION]` a choice made and why · `> [!QUESTION]` something needed from me ·
  `> [!RISK]` what could break · `> [!NEXT]` what happens next · `> [!WAITING]` blocked on an agent or CI ·
  `> [!BLOCKED]` can't continue. NOTE / TIP / IMPORTANT / WARNING / CAUTION keep their GitHub meaning.
- A callout is a headline on the marker line (≤ ~8 words, readable alone), then at most two sentences on `> ` lines.
  `> [!DONE]- …` starts it folded.
- `[!QUESTION]` is for a single free-text question: at most one per reply, as the last callout.

## Commands

```bash
npm run dev         # vite dev server (leave running)
npm run build       # tsc --noEmit + vite build
npm run typecheck   # both src and tools tsconfigs
npm run typecheck:fast  # same two projects via the native TS 7 compiler — ~7x faster — then the website check
npm test            # vitest run (single pass)
npm run test:watch  # vitest watch mode
npm run build-all   # regenerate public/data/*.bin from raw catalogs
npm run build-tiers # alias for build-all — emits per-tier .bin variants
npm run format      # prettier, only files this branch touches (format:all = whole repo)
npm run move-files  # move/rename files, TS+CSS references rewritten; exit 1 = findings (packages/move-files/README.md)
npm run refactor    # refactoring CLI (rename/delete/refs, prop-refs/rename-prop/remove-prop, params-to-object on TS 7; extract/inline on ts-morph) → .claude/skills/refactor/SKILL.md
npm run record-tour # offline 4K tour recorder → tools/record/README.md
npm run perf        # headless GPU-timing harness → tools/perf/README.md
npm run perf:cpu    # main-thread ms per frame row at the perf poses → tools/perf/README.md
npm run shot        # screenshot of any deep link → tools/shot/README.md
npm run mock        # ?mock=<name> mockup in the real UI, re-shot on every save (~0.3 s) → tools/mock/README.md
npm run loadtime    # cold-load milestones on throttled 3G/4G → tools/loadtime/README.md
npm run phone       # Android phone over USB: serve, open, shot, net, trace → tools/phone/README.md
npm run capture-featured # palette-card + cosmic-structure thumbnails → tools/capture/README.md
npm run capture-structures # structure thumbnails from DSS2 sky cutouts → tools/capture/README.md
npm run structure-audit  # import matrix + structure/quality audits page → tools/structure-audit/README.md
npm run desktop     # desktop app in dev: builds main + control page, opens it windowed as "Skymap" → docs/DESKTOP.md
npm run brand -w packages/desktop  # icon set + dmg/installer bitmaps from the brand page (needs Playwright Chromium)
npm run dist -w packages/desktop   # unsigned dmg + Windows installer into packages/desktop/release/
```

`typecheck:fast` is the inner loop on TypeScript 7 (installed beside 6 as `typescript-native`, because eslint, `astro check` and `move-files` need the 6.x JavaScript API); `tsc` (6.x) stays the gate for `npm run build` and CI — treat a `:fast`-only failure as a TS 7 difference and confirm against `tsc`.

For `npm run perf`, read the `perf` skill first (measure before _and_ after any renderer/perf change); **in a worktree pass `--url http://localhost:<port>`** from _your_ server's `Local:` line or you silently measure another branch's server.

Tmux/worktree helpers live in `tools/dev/` (`skymap-tmux.sh`, `skymap-wt-clean.sh`); closing a tmux window does **not** remove its worktree. Use `EnterWorktree`/`ExitWorktree` only in single-window flows.

## Deep docs — read before touching these areas

These are **mandatory pre-reading** for the task areas below, not optional background. The always-resident context deliberately excludes them; open the file FIRST when your work lands in its area.

- Touching `tools/` parsers, catalog builders, fetchers, or anything under `data/` → read [docs/DATA.md](docs/DATA.md) FIRST (pipeline model, binary format, local-volume override, data-refresh orders, MCPM, catalog gotchas, new-source checklist).
- Any deploy, R2 sync, cache/CORS, or `.env` question → read [docs/DEPLOY.md](docs/DEPLOY.md) FIRST (Workers Assets vs R2, full deploy steps, cloudLoader/dataUrl).
- Touching `src/services/gpu/`, `engine`, shaders, or debugging rendering → read [docs/RENDERER.md](docs/RENDERER.md) FIRST (renderer map + hard-won WebGPU landmines). Attribute indices: `galaxyPointRenderer.ts` `SLOTS_PER_GALAXY_POINT` and the shader's attribute layout must agree byte-for-byte.
- Touching `packages/desktop/` (the Electron kiosk and dome app) or the R2 offline inventory → read [docs/DESKTOP.md](docs/DESKTOP.md) FIRST (process map, data mirror, local HTTPS server and CA, relay wiring, build and installers, landmines).
- Touching anything a person sees or operates (app UI, website, dev overlays) → read [docs/superpowers/conventions/ui-ux.md](docs/superpowers/conventions/ui-ux.md) FIRST (interaction tests, layout and type tokens, copy rules, the before-you-commit self-check).

## Compact Instructions

When compacting, always preserve: current branch + HEAD + open PR; every in-flight background agent/task and its state; SDD workspace/ledger paths; open decisions and the immediate next actions. Where an SDD ledger exists (`.superpowers/sdd/<plan>/progress.md`), treat it as the authoritative resume map and keep only a pointer to it, not a re-summary of it.
