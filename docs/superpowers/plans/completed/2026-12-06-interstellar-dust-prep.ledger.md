# Ledger: 2026-12-06-interstellar-dust-prep

Plan: docs/superpowers/plans/completed/2026-12-06-interstellar-dust-prep.md
Parallelism: P1, P2 and P3 run concurrently, one PR each. P4 starts after P1 merges. (owner, ask Qpb5)
Ruling: no perf gate for P1–P4 — every PR is pixel-identical, and P2 proves it by shot parity — cost if wrong: an unnoticed shader slowdown in P2, which the feature PR's perf run catches.

Task 0: complete (2d66a52ef), spec + plan on worktree-edenhofer-dust-volume
Task 4 (P3): complete (36a5eef7c) opus, branch dust-prep-colour-samples, wt agent-ac5b26d46884cbae4; deviations: tri-state sampledColour, optional on SlabView, reuses per-call `touched`; review dispatched
Task 1 (P1): complete (80ee6c823) sonnet; Task 2 (P1): complete (d1b51a847); deviations: cosmicWebDensityRegionPlanner wrapper, sink test in createDetailRegion.test, one plan-signature cast; final review dispatched
Task 3 (P2): complete (620d63308) opus, branch dust-prep-volume-sample, wt agent-a801702c020f7e9ab; shots byte-identical for variants 0/1 (jitter pinned temporarily); variant 2 unshot; review dispatched
P3 review: fix — (1) drop tri-state (two-state per spec), (2) written set keyed by view in renderFrame (per-batch `touched` breaks across a view's later sections); executeFrame header 76 lines = old debt, offered as follow-up. Fix round sent to the P3 implementer.
P2 review: ship after naming fix — variant 2 and LEVELS proven token-equivalent by side-by-side read; fix round (RegionSpans → settledSpan/intoSpan/outSpan) sent. Spec sampleField → sampleVolume fixed on P1 branch.
Ruling: no perf run for P2's runtime `regionMode` argument — single call site, inlined by every driver, so variant 0 keeps no region cost in practice — cost if wrong: a few comparisons per march step at REGION 0, caught by the feature PR's perf run.
P2 fix: f49c13e17 (rename). Landing: PR #1204 (dust-prep-volume-sample), CI watching.
P3 fix: 1c079f47e (two-state read, per-view written set in renderFrame). Landing: PR #1205 (dust-prep-colour-samples), CI watching.
P1 review: fix — (1) type-safe generic-K planner (no unknown cast), (2) per-field sink routing test, (3) storage filter on rows, (4) drop region-level Id generic. Fix round sent.
P1 fix: e09db32c0. Landing: PR #1206 (worktree-edenhofer-dust-volume), CI watching.
Landed: #1206 (P1), #1204 (P2), #1205 (P3) squash-merged 2026-12-06 on the owner's word; main at 68a131131.
P4 (Tasks 5–6): dispatched opus, isolation worktree, branch dust-prep-volume-unit off origin/main 68a131131.
Task 5 (P4): complete (c75cc92cf); Task 6 (P4): complete (0ae2b874e) opus, wt agent-a9edd5aba9bd1ee66; deviations: flow converts in flowFieldMetaFromCube, ScalarCube keeps file units + unit field, local IAU consts in shared, generic regenerate message, roadmap "Dust round the Sun" built→extractDustCube.py (copy change, owner eye), plan Task 7 list wrong (no CF4/polyphorm SCFD; runtime SCFDs = flowfield + mcpm-workbench). Final review dispatched.
P4 review: ship + low fixes — (1) loadScfdVolume comment, (2) packLogTraceVoxels stale ref, (3) backlog detail stale path, (4) pc createDetailRegion test, (5) encoder -1 guard + full order pin, (6) SCFD header history trim. Adjacent: ATTRIBUTIONS MCPM "16-bit" line → owner ask. R2 prune line widened in Task 7. Fix round sent to the P4 implementer.
P4 fix: 2a7dbfaed. Backlog prune line: 0077e6b51. This worktree now sits detached on origin/dust-prep-volume-unit (dev server :5174); data/raw has symlinks to main's mcpm/cf4/mcpm-workbench inputs + extracted v_mean_CF4pp.npy.
Task 7: re-baked v2 pyramids + bricks + v4 flowfield into main's public/data; all payloads byte-identical to v1/v3. LANDMINE hit: P4's buildDataManifest allowlist drops v1 entries — main's manifest.json briefly lost v1 (main's cosmic web blank). Restored as union of main-builder + P4-builder manifests (227 entries). Main's predev will drop v2 entries again (harmless until deploy).
Shots main vs P4 (same server): mcpm + 2mrs 0 px >8; flow = animation noise floor.
Landing: PR #1207, CI watching. Next: plan for Data/Feature/Stars (explorer fact sheet running).
P4 CI green on #1207 (typecheck·test·format, cargo, Workers). Awaiting merge word; sync-r2-secure before deploy.
P4 deletion audit: ~265 LOC safe-now (applying via sonnet agent, kept the full VOLUME_UNIT_ORDER pin) + done moves commit; needs-ruling A (drop checked-in .scfd fixture), B (VolumeUnit derived from VOLUME_UNIT_ORDER, drops -1 guard), C (verifyFlowField reuses flowFieldMetaFromCube) → owner ask.
