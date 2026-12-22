# Worker task pool / Milky Way boot freeze: resume map (2026-12-21)

Main is at 65dfb2d06. Merged today:
- #1233 CPU levers
- #1236 Vite ignores .claude/
- #1237 Milky Way field visibility gate

## In flight
- 2026-12-21: owner answered V81N: deep-equal input + base-seq delta (no tokens); keep pin; tracks only in registry (slot holds trails); apply 6 doc fixes; APPROVED. Agent abaed2b resumed to apply them (merge origin/main, no force-push). On its report: SDD PR 1 (Tasks 1-5) per sdd-execution.md, implementers sonnet + isolation worktree.
- Owner still uses :4445 in DevTools: do NOT stop it.
- **Agent abaed2b5818a7a44e** is writing the spec and plan, docs only, on branch `worker-task-pool` (its own agent worktree):
  - Files: `docs/superpowers/specs/2026-12-21-worker-task-pool-design.md`, `docs/superpowers/plans/2026-12-21-worker-task-pool.md`.
  - It was told by message that sampled trails become an asset and `createAsyncDerived` is dropped.
  - On its report:
    1. Read both docs and check rulings 1–6 below are applied. Check `createAsyncDerived` is gone, sampled trails are an asset row, and the plan's first task proves a module worker with lazy `import()` builds in production.
    2. Run the entanglement radar over the spec and plan.
    3. Show the owner and get their OK.
    4. Then run SDD execution: PR 1 is the pool plus the grown `req`, then the feature PRs. Remove the agent worktree afterwards.
- **Background servers, all mine:**
  - :5173 dev, task b0hkf3kar (keep running).
  - :4443 phone build of main, b20byb9go.
  - :4445 unminified phone build with source maps, by0a46pl1, built by `scratchpad/serveReadable.mts` into `.phone/dist-readable`. The owner may be using it in DevTools.
  - Asked the owner whether to stop :4443 and :4445.
- **Phone tabs:** close them when done with `npm run phone -- close --origin https://192.168.8.10:4443 --origin https://192.168.8.10:4445`.

## Owner rulings (asks Tr23 and kZ8e, plus chat)
1. Generic pool: one module worker, a `TASKS` registry of lazy `*.task.ts` pure functions, and `runTask`. Results transfer automatically; under Node the task runs inline. A convention test keeps tasks pure.
2. The Earth cube sphere (`concatCubeSphereFaces(48)`) and the Schwarzschild LUT become asset rows whose fetch is `runTask`. The renderers take the data on commit.
3. The field model becomes an asset row. The Layer asset contract grows so `req` can read settings (the owner said yes). Its demand is `milkyWayDisk`, and it replaces #1237's planner gate.
4. Field model task: one task, and the worker keeps the 9-node graph keyed by identity tokens. Only changed outputs return; the main thread merges them, keeping identity.
5. Sampled trails become an asset row (tracks as asset data, trails built by a task). `createAsyncDerived` is dropped: assets are the one async seam.
6. Packaging: PR 1 is the pool, the migrated point bake and asteroid decode, `runDisposableWorker` deleted, and the grown `req`. Then feature PRs: (a) the Earth mesh and the LUT, (b) sampled trails, (c) the field model.
- Out of scope:
  - The label director (`runLabelDirector`): per-frame and camera-bound. Profile it first.
  - The ISM fluid's GPU cost: the owner wants it faster and non-blocking, e.g. steps spread over frames. Separate work.

## Open offers, not yet answered
- A `--sourcemap` flag for `npm run phone -- serve`.
- Fix the flaky `tests/tools/refactor/cliArguments.test.ts` (5 s timeout on CI).
- Profile the remaining ~0.6 s freeze at ~10 s after boot (likely star catalog streaming).
- More boot pairs for ctaReady. #1237 merged regardless.

## Measurements
Phone cold boot, main vs gate:
- Freeze: main 1.34–1.38 s at about 3 s; gate 0.81 s at 0.16 s and 0.57–0.59 s at about 10 s.
- Fluid steps = 1 probe: the freeze at about 3 s was gone in 4 of 4 boots.
- Brave trace: `.phone/boot/2026-12-21T17-36-57-747Z/trace.json`.

## SDD ledger
- Plan worktree for PR 1: `.claude/worktrees/agent-abaed2b5818a7a44e`, branch `worker-task-pool` (upstream set), HEAD bba53e6c4. npm ci done, public/data linked.
- Docs agent done: deep-equal input + base-seq delta; tracks carried fetch→commit by a local variable (Task 9). (e): ismMap grid tier-free, so req stays `{ tuning }`.
- ANSWERED gdqT: PR 2 runs in PARALLEL with later PRs once PR 1 lands (separate worktree per plan stream); perf gate = PR 1 phone build proof only, PRs 2-4 full A-B; Task 9 value { tracks, trails } shared immutable refs (docs f4040898f). Was: ask gdqT: parallelism (rec: one at a time), perf gate (rec: PR 1 build proof only, PRs 2-4 full A-B), Task 9 carrier (rec: value { tracks, trails } with shared refs instead of the local variable).
- Next after the answers: dispatch PR 1 as 2 dispatches in that worktree, run serially: (A) Tasks 1-3 pool (Task 1 production proof incl. phone), (B) Tasks 4-5 migrations + req(ctx). Task 5 is review: yes, so Opus. Then one final review, PR, CI watch.
- Dispatch A (Tasks 1-3), sonnet, BASE f4040898f, agent aaed16086732fb0f1, running. On report: run the phone proof of Task 1 myself (agent says how to trigger the ping), then dispatch B (Tasks 4-5).
- Dispatch A DONE: 165cf55eb (T1), e595c10c7 (T2), 04cf46b15 (T3). Needed `worker: { format: 'es' }` (iife inlines import()). Rows are `{ load, pin? }`; transferablesOf recurses; `ping` row kept (TaskName needs a row; tests use it).
- T1 phone proof PASSED (Chrome 159 on the OnePlus, build of 165cf55eb on :4447): taskWorker chunk fetched, reply `{pong:42,...}`. Server stopped, tab closed. Probe: scratchpad/phonePing.mts.
- NOTE for Task 12: a pinned stateful task must NOT transfer buffers it keeps cached (fieldPack.packed) — transfer neuters the worker's copy. Return copies or opt out of transfer for that task.
- Dispatch B (Tasks 4-5), sonnet, BASE 04cf46b15, agent a7d1c8a5586ec5dd6, running. On report: mid-branch review of Task 5 (review: yes), then final whole-branch review, open PR 1, watch CI.
- Dispatch B DONE: 248a25c75 (T4), 94f779a90 (T5). Point catalog now structured-cloned (no slice+transfer; same memcpy). AssetReqCtx.settings = EngineSettingsState. Draft PR #1238 opened; CI watch running; Opus whole-branch review (agent adab87d1706e7681f) running. On review: one fix round by a sonnet implementer, then mark ready + ask the merge word.
- CI on #1238 GREEN at 94f779a90 (all jobs). Waiting on the Opus review.
- Opus review DONE: not merge-ready. Fix round (sonnet, agent af68de702da6f2318, BASE 94f779a90) running on: dead `?worker` import, dead worker hanging the pool (test first), purity test following imports, restoring assetWiringRequestShape guard, unpinned → highest free worker, drop `id`, inline structuredClone args, stale refs, task file into utils/, folder rename services/worker → services/taskPool.
- OPEN for the owner (pre-existing, adjacent): FormatVersionError loses its class through a worker (already before this branch), so in the browser the asteroid slot retries the big file and shows no alert. Ask "fix in this branch?" with the merge ask.
- PR 2 A-B: also watch worker memory (persistent workers keep the cloned point cloud until GC).
- Fix round DONE: HEAD 9b97de3b6 (8 commits). Pin routing still untested (no pinned row yet): test it in PR 4 Task 12. CI watch running.
- CI GREEN at 9b97de3b6; #1238 marked ready. Ask UHZ9 open: merge word + FormatVersionError (rec: fix in PR 2's branch). After merge: wt-close-style cleanup of this worktree NOT yet (PR 2/3 need new worktrees from main, run in parallel).

## PR 1 LANDED: #1238 squash 374bdc97a. Old worktree + branches removed. Main pulled.
- UHZ9: merged on the owner's word; FormatVersionError fix rides PR 2's branch.
- PR 2 (Tasks 6-7 + error-class fix): agent aa5199b76452296ae, isolation worktree, branch worker-pool-earth-lut. Running.
- PR 3 (Tasks 8-10): agent a66b25e1ba7187b2e, isolation worktree, branch worker-pool-sampled-trails. Running.
- On each report: phone A-B (main build on :4443 restarted at 374bdc97a vs the branch on its own port; PR 2 includes time-to-Earth and worker memory), Opus review, fix round, PR, CI, merge ask. PR 4 starts after PR 3 lands? No: PR 4 depends only on PR 1; start it once one of these frees up.
- PR 3 implementer DONE: wt .claude/worktrees/agent-a66b25e1ba7187b2e, branch worker-pool-sampled-trails, HEAD 72e78e339. Deviations: no setTrails (pass reads committedSampledTrails(state.slotsByKey); PassState pick widened); one core row sampledTracksAssetRow, demand always, priority 1100. Deep link #focus=body-voyager1. Opus review abeac5cdf6a6c62ff running; branch served on :4448 (task bn5ousdqx) for the A-B.
- PR 4 (Tasks 11-13): agent afa42f1c6d5a570d3, isolation worktree, branch worker-pool-field-model. Running.
- BLOCKED: phone dropped off adb (wireless debugging) before the PR 3 A-B. Servers up: main :4443 (bc3y2vbv5), PR 3 :4448 (bn5ousdqx). A-B recipe: alternate `npm run phone -- boot '#focus=body-voyager1' --url https://192.168.8.10:<port> --for 12000` x3 each.
- PR 2 implementer DONE: wt .claude/worktrees/agent-aa5199b76452296ae, branch worker-pool-earth-lut, HEAD 1d21f3054. Earth row demand always prio 2 (setEarthMesh + generic replaceMeshBuffers, mesh starts empty); LUT row always prio 3 (pass enabled once lutSlot committed); error fix test NOT red-first. Links: #focus=body-earth, #focus=blackhole-sgr-a-star. Opus review ade63a9c030a5f4d4 running; branch served on :4449 (bfjb8hpnz). A-B needs the phone back.
- PR 3 review DONE: correct + lean; fixes sent to a66b25e1ba7187b2e (revert PassState slotsByKey → commit into gpu.sampledTrailRenderer per plan, test rewrite, docs drift, prio 91, closure hoist, wording). The :4448 build predates the fixes: rebuild before the A-B.
- PR 2 review DONE: not merge-ready; fixes sent to aa5199b76452296ae (cancel slots on destroy [test first], gate Earth row passes incl. atmosphere on earthMeshSlot.committed(), drop replaceMeshBuffers for resizable buffers + explicit slots, uploads → render/jobs JobFns, LUT priority behind catalogs, encodeTaskError primitives only + non-throwing reply, trim comments). Stopped the stale :4448/:4449 servers; rebuild both after the fixes for the A-B.
- PR 3 fix round DONE: HEAD 280873f83 (commit labels slightly off; squash fixes it). Draft PR #1241 opened, CI watch running. A-B still pending on the phone (rebuild :4448 from this HEAD).
- PR 2 fix round DONE: HEAD 53c453e23. Draft PR #1242 opened, CI watch running. A-B pending on the phone (rebuild :4449 from this HEAD).
- #1241 CI GREEN at 280873f83.
- PR 4 implementer DONE: wt .claude/worktrees/agent-afa42f1c6d5a570d3, branch worker-pool-field-model, HEAD 24bbabd8c. Deviations: req = flat GalaxyFieldMixtureInput via runtime.fieldInputFor; slot value { input, model, seq }; demand near approachSun band (not shown) + gates milkyWayDisk; PRIORITY 87 COLLIDES with PR 2's LUT row (87) — fix at whichever lands second; createDerived → src/utils/cache/. Opus review running.
- #1242 CI GREEN at 53c453e23.
- PR 4 review DONE: v2-correct; fixes sent to afa42f1c6d5a570d3 (v1 coupling [test first], tool-app one-in-flight, prep compiles before commit, random seq base, Derived type move, docs/nits). Ranks: field model 87, PR 2's LUT → 88 + a distinct-ranks convention test (sent to aa5199b76452296ae). Accepted: release <80 pc discards the model.
- PR 2: LUT → 88 + tests/conventions/assetRowPriorityDistinct.test.ts (family ranks 10/11/82 allowlisted). HEAD bb9ac8492; CI watch running.
- PR 4 fix round DONE: HEAD 3d8592925 (one commit). v1: req null → commits null at once (row still enqueues). Draft PR #1243 opened, CI watch running. Merge order to expect: BACKLOG.md conflicts between #1242/#1243 (adjacent lines) → merge main into the later one.
- #1242 CI GREEN at bb9ac8492.
- #1243 CI GREEN at 3d8592925. ALL THREE feature PRs (#1241 trails, #1242 Earth+LUT, #1243 field model) reviewed, fixed, green, draft. Only the phone A-Bs remain before the merge asks.
- NEXT when the phone is back: `npm run phone -- devices`; main build is on :4443 (bc3y2vbv5, at 374bdc97a). Serve each branch build in turn from its worktree on :4448/:4449/:4450 (`npm run phone -- serve --build --port <n>`). Alternate main/branch 3x with `npm run phone -- boot '<link>' --url https://192.168.8.10:<port> --for 12000`:
  - #1241 `#focus=body-voyager1`
  - #1242 `#focus=body-earth` (time-to-Earth: a clear regression HALTS) + `#focus=blackhole-sgr-a-star`
  - #1243 `#focus=milkyWay` (longest gap, ready, first-disk; worker memory)
  Close tabs after. Report ms + fps, then mark ready + one merge ask. Merge order #1241 → #1242 → #1243 (merge main into the later ones; BACKLOG.md adjacent-line conflicts expected). /feature-done rides #1243 (the last PR).
- PHONE A-B #1241 (#focus=body-voyager1, 3 pairs): fcp/mounted equal; longest gap equal (~0.59 s at 7-11 s, the star-catalog freeze); `loaded` (__skymap.ready) LATER on branch: 6.98/5.71/6.91 s vs main 5.46/4.78/4.51 s (~+1.6 s). Likely cause: sampled-tracks row runs last (prio 91, 2-wide queue) + worker cold start, and `ready` now waits on it. Check the filmstrips for when the trail appears (main .phone/boot/2026-12-21T22-04-40-350Z vs branch ...22-04-53-558Z) before the merge ask.
- 22:05: ALL my background shells died at once with exit 144 (dev :5173, phone servers :4443/:4445/:4448/:4449). Not restarted yet; asked the owner.
- Filmstrip confirms: branch shows the Voyager scene ~1-2 s later. Fix sent to a66b25e1ba7187b2e: raise sampled-tracks to the first free rung after Earth (2). Then re-A-B #1241.
- #1241 priority fix: HEAD 8866c10de, sampled-tracks rung 3. CI watch started. Re-A-B pending the owner's OK to restart servers.
- #1241 CI GREEN at 8866c10de. Still waiting on the owner's OK to restart servers for the A-Bs.
- RE-A-B #1241 at 8866c10de (voyager, 3 pairs): loaded branch 4.75/4.42/5.03 s vs main 6.31(cold)/5.16/5.20 s → branch ~0.2-0.4 s EARLIER; longest gap equal (~0.57-0.61 s, star-catalog freeze at 6-10 s). fcp/mounted equal. #1241 passes its gate. Servers restarted on the owner's yes: dev :5175 (bewediwp7), main :4443 (brt2lyk00); :4448 stopped; #1242 on :4449 building; :4445 readable to restart after the A-Bs.
- A-B #1242 Earth (3 pairs): loaded main 4.09/3.99/3.98 vs branch 4.36/3.96/4.07; first-Earth frame (centre-brightness detector) main 3.30/2.96/3.12 vs branch 3.37/3.01/3.04 → NO time-to-Earth regression; gap equal 0.59 s.
- Black-hole A-B: every run empty — the phone browser went away (no DevTools socket) at the start of the run. Needs the owner to reopen Brave/Chrome. Then: black-hole A-B (4449), then #1243 (#focus=milkyWay; build its branch on :4450), then restart :4445 readable.
- :4445 unminified main (374bdc97a) restarted (b8o851jwt) for the owner's own testing.
- :4445 now serves an UNMINIFIED LOCAL MERGE of #1241+#1242+#1243 on main (worktree .claude/worktrees/all-workers-test, detached, 'local test merge' commits, NOT pushed; task b0katy57e) for the owner's testing. Merge conflicts seen (also expected at real merge): taskRegistry.ts rows (keep all), BACKLOG.md (drop all the removed lines). Typecheck + pool/rank tests green on the merge. Finding: every task chunk is emitted twice (worker graph + main graph via TASKS loaders on the inline path) — harmless, never fetched; check later. Remove this worktree when done.
- DUP CHUNKS root cause confirmed (earthMesh copy A referenced by main chunk fonts-*.js via runTask→TASKS; copy B by taskWorker-*.js). Fix agent aa6f52b950e1839e4 on branch fix-task-chunks-once (from main): rows lose pin → PINNED_TASKS set; inline path in its own module behind a PROD-foldable condition; guard test. Own small PR, land BEFORE #1243, then #1243 merges main and moves fieldModel into PINNED_TASKS.
- Owner saw buildSampledTrails 3x in the worker. Desktop probe (scratchpad/taskCalls.mts, headless chromium vs :4445 merged build, #focus=body-voyager1): ONE sampledTrails request (439 ms), one each of earthMesh/pointBuffer/deflectionLut. Asked the owner for device/link/thread. Candidate causes if repro'd: Layers rebuilt (new slot, uncancellable worker job) or a slot reload; general guard = runTask takes the slot's AbortSignal (queued jobs dropped, running results discarded) + in-flight dedupe keyed by name + primitive args.
- Dup-chunk fix DONE: PR #1244 (branch fix-task-chunks-once, 870310d58, wt agent-aa6f52b950e1839e4). Main build 5 task chunks for 3 tasks → 3. CI watch running. Land before #1243; then #1243 merges main, drops its row's pin, adds fieldModel to PINNED_TASKS + the pin test.
- #1244 CI GREEN. Ask 5nhi open: merge #1244, #1241, #1242 (black-hole A-B not run; rec merge now). Merge order if yes: #1244 → #1241 → #1242 (merge main into each later one; BACKLOG + taskRegistry conflicts: keep all rows, drop removed lines; #1242's LUT row loses pin? no pin there). Then #1243: merge main, fieldModel → PINNED_TASKS + pin test, phone A-B #focus=milkyWay.
- 5nhi ANSWERED: merge #1244, #1241, #1242 (now). #1244 MERGED 7b4a5daff. Main also got #1239 (font atlas core row; coreAssetRows.ts DELETED → core rows are named fields on state.assets in engine.ts). #1241 merge-main in progress by a66b25e1ba7187b2e (add sampledTracks to state.assets). Then CI → merge #1241 → merge main into #1242 → CI → merge #1242 → #1243.
- #1241 merged main → 7565559db (sampledTracks on state.assets); local pool+trail tests 26 pass; CI watch bpbd7lcco. Next: merge #1241 on green → merge main into #1242 once.
- #1241 MERGED f8993c8a9. #1242 merge-main sent to aa5199b76452296ae. NEW effort: ISM fluid GPU stall (144 steps × 2 dispatches 1536×512 in one submit ≈1.5 s on phone); design ask uCbd open (spread over frames via 'pending' stage rows, adaptive budget, base after #1243).
- #1242 MERGED 938f6f590. #1243 merge-main + PINNED_TASKS sent to afa42f1c6d5a570d3; then CI → phone A-B #focus=milkyWay → /feature-done → merge ask.
- #1243 merged main → 94fc91893 (PINNED_TASKS), CI green. Servers: main 938f6f590 :4443 (bb9e4uuj1), #1243 :4449 (bri58ytv8). A-B #focus=milkyWay blocked: phone's foreground app was Mail, browser painted no frames.
- #1243 A-B milkyWay: loaded branch 7.49/7.22/6.93 vs main 8.62/7.44/8.09; longest gap ~1.4 both (main @~2s, branch @~5s = GPU fluid after commit). Traces: >50ms main-thread tasks 12 main vs 11 branch. DoD: inventory/deletions/backlog verified; deletion audit agent running; smoke eye-checks pending owner.
- Deletion audit #1243: safe-now (~−65) sent to afa42f1c6d5a570d3; needs-ruling + eye checks + fluid design in ask PzEb (closes uCbd). Branch dev server :5174 (b5ta1gbh1). Base-branch question dropped: fluid branch starts after #1243 lands.
- PzEb ANSWERED: eye checks pass (disk, dust, lens, HDR/tier) EXCEPT tool app FAIL: "planField: the field has not synced yet" at createGalaxyEngine.ts:516 → fix sent to afa42f1c6d5a570d3 (failing test first) + delete GalaxyFieldModelGraph.d.ts. Rulings: keep IsmMap* aliases, keep typed-array branch in reuseEqualInput.
- FLUID STALL RULINGS (PzEb): spread steps over frames; stage `run` may return 'pending' (key not recorded, re-run next frame, downstream waits on token; progress {key, step} in FieldState; key change restarts at 0); adaptive ~6 ms GPU/frame timed by onSubmittedWorkDone; keep previous map on rebuild, nothing on first build. Branch starts after #1243 lands.
- #1240 (grain mip) landed on main; merged into #1243 → eed67f1a7 (grain bake starts on model request, contrast from tuning). CI watch bfsic7q3v. Tool-app recheck ask VSyo open. Then feature-done moves → merge ask.
- planField error persisted because Vite watch ignore '**/.claude/**' (#1236) also ignores a worktree server's OWN files → stale transforms; restarted :5174 (b1e9nzete), headless probe: no planField error. Adjacent bug to offer: anchor ignore to ${root}/.claude. CI red on eed67f1a7: priority collision after #1209 → agent merging main + rerank.
- #1243 → 20fa7dca1: merged main; priorities field model 87→89, LUT 88→91 (#1209 dust took 87+88). MAIN IS RED since #1209 (LUT 88 vs dust 88) — #1243 merging fixes main. CI watch b2cc01tmi. Vite watch fix PR agent a7a50b5f4e0b9625b running.
