# SDD ledger — plan: docs/superpowers/plans/2026-12-25-stars-rs-v2-port.md

Spec: docs/superpowers/specs/2026-12-25-stars-rs-v2-port-design.md
Convention: docs/superpowers/conventions/sdd-execution.md (wins over upstream skill)

Ruling: parallelism = this one plan, dispatches serial — only plan in flight on this branch — cost if wrong: none.
Ruling: perf gate off — spec non-goal "runtime changes"; bytes identical until T12 — cost if wrong: a T12 render regression found at the visual check, not by perf.
Ruling: implementers work in this worktree (no isolation) — sdd-execution.md "one worktree per PR"; the isolation memory forbids only the main checkout — cost if wrong: none (branch is ours alone).
Ruling: dispatch grouping D1=T1+T2 (sonnet), D2=T3+T4 (sonnet), D3=T5+T6 (opus), D4=T7+T8 (opus), T9 controller, D5=T10+T11 (sonnet), T12 controller+inline; one mid-branch review after T7 covering T5–T7 (review: yes) — cognitive locality — cost if wrong: extra orientation turns.

## Dispatches
D1 T1+T2 sonnet BASE 337d0108b running (agent af81c843)
Task 1: complete (commit 0dfb09afa) — sonnet, 58 tool uses
Task 2: complete (commit 7c43cf4c9) — sonnet; deviations: shared tests/fixtures/starOctreeOfRows.ts; starCatalogRecord.test → starPhotometryLut.test; DATA.md SKST row removed. Rust comments still name starCatalogFormat.ts → D2 fixes.
D2 T3+T4 sonnet BASE 7c43cf4c9 running
Task 3: complete (commit 8963351cf) — sonnet; compare.rs + --compare deleted; JSON line hand-built (key order); smoke bake --pages 1 fails in constellations (168 unresolvable vertices: one page lacks anchor stars).
Ruling: T3 smoke checkbox deferred to T9's full bake — a 1-page bake cannot resolve constellation anchors, not a seam defect — cost if wrong: a flag bug found at T9 instead.
Task 4: complete (commit c72006750) — sonnet; one-off check equal sets (gaia 49/49, hip 104/104 incl. companions); selectHipEntries deleted (unused).
D3 T5+T6 opus BASE c72006750 running
PR #1270 draft opened; pushed at c72006750; CI watch running
CI green on c72006750 (prep T1–T4), incl. new stars-rs job
Task 5: complete (commit 1b9a9ffea) — opus; js_round uses V8 ceil form (exact); js_number tie-to-even fix; js_pow black_box vs exp10 rewrite; log2/log10 hand-ported from V8 fdlibm.
Task 6: complete (commit 853dd514a) — opus, 109 tool uses total D3; seeded_input.rs landed here; scratch cross-check vs TS stratify bit-identical on ~530k records. Interface: d3-report.md.
Ruling: no FMA copy of Node darwin-arm64 log10 fusion — plan's no-FMA rule; ~1e-5 odds per bake — cost if wrong: T9 blob absMag byte diff → HALT to owner.
Ruling: T8 fixtures use LUT-snapped magnitudes — pow is platform libm (as V8), glibc vs Apple may differ 1 ulp on unsnapped inputs; snapped = 128 inputs, checkable — cost if wrong: CI fixture test flaps Mac vs Linux.
D4 T7+T8 opus BASE 853dd514a running
Task 7: complete (commit 9e4d545c8) — opus; digest pinned 74b2a69f (production grid key order {bits,cellEdge,origin}); with the TS test's literal order {bits,origin,cellEdge} Rust gives 2a8af3b2 = TS.
Ruling: accept 74b2a69f as the seeded digest — same bytes as TS for production key order, proven both ways — cost if wrong: none; T9 is the binding proof.
Task 8: complete (commit 7d4ff0870) — opus; fixtures 210 KB/79 files (ref2000 118 KB fixed by referenceStarCut); chunked = 160 pc box, mags [-2,14], caps 600/24 → 6 index-rooted chunks, depth 3; ref200/2000 index-only (stratify→write, no chunk step); 2 #[ignore] population tests to un-ignore in T12.
T9 bake running; mid-branch review T5–T7 (opus) running in parallel
Task 9: PASS — Rust full bake (wrapper, 256 pages) index ae004fc2 byte-equal; 882 reachable chunks, same names, 0 byte diffs (walked from both indexes). 16,815,197 stars. 148 s wall, 677 s user, peak RSS 6.3 GB (TS: ~22 min, 16 GB heap). Stats: famousSubtracted 34, hipGaiaSubtracted 227, positionalGapSubtracted 0 (gate off). Also closes T3's smoke checkbox (wrapper exit 0, one JSON line).
Review T5–T7 (opus, 47 tool uses): spec ✅, quality yes; 0 C / 0 I / 7 Minor → review-t5-t7.md.
M4+M7 fixed inline (90aeae95e). M1, M2, M3, M5, M6 → fix commit at the head of D5 (one round, no re-review).
Ruling: M6 — delete `matches_node_crypto` (restates sha2); keep `mulberry32_matches_ts` (localises a digest miss cheaply, and the fixture inputs depend on it) — cost if wrong: one small test.
D5 fix-round + T10 + T11 sonnet BASE 90aeae95e running
D5 (sonnet, 107 tool uses): fix round 174d41dac (M1 M2 M3 M5 M6; fixtures unchanged); Task 10: complete (c1bd80aa0); Task 11: complete (fc44b832d). flate2 kept (dust.rs GzDecoder reads brick archives). Pushed fc44b832d; CI watch running.
Adjacent finding: packages/website/src/data/docsScienceFacts.ts:66,:222 still say stars are not dust-corrected (stale since #1210) → ask owner "fix in this branch?".
Task 12 (controller inline): gate + 2 #[ignore] removed, README ref fixed; cargo test 53 passed 0 ignored; fixtures unchanged. Re-bake into scratch t12-out running.
Task 12: committed 0a900dfe0 — dedup re-bake: famous 34→119, gap 0→96, stars −181, index records 30108→30046, 882 chunks (857 identical, 25 renamed). Pushed.
Visual check staged without touching main: worktree public/data = leaf symlinks to main + star-catalog swapped to scratch t12-out (stage_data.py before|after in scratchpad). Dev server :5174 (this session). Shots: scratchpad/shots/{hyades,orion,home}-{before,after}.jpg.
Ruling: bake into main public/data + R2 sync only after the owner passes the visual check — main's data is shared; sync is outward — cost if wrong: none.
Final review (opus) running on 0a900dfe0.
Final review (opus, 51 tool uses): spec ✅ code; not ready — 0 C / 6 I / 12 M → final-review.md. I6 = controller (PR body, T12 tail, sync, feature-done).
Ruling: delete seeded_bake_matches_ts_digest + encoded_object_matches_ts_bytes + golden — fixtures_match_committed_files byte-pins the same writer; TS decode tests are the spec's parity check — cost if wrong: a framing bug localised less precisely.
Ruling: delete dust.rs coefficients_are_the_published_values (M7) — restates code; the spec line asking for it was mine, written when two copies existed (TS + Rust); now one copy — cost if wrong: an accidental constant edit goes unnoticed by tests (expected.json column τ still catches it via the dust fixture test? only if it uses coefficients — no; accepted).
Ruling: M6 keep JS-exact number text and log ports; restate the reason (stable chunk hashes vs the shipped bake; platform-independent logs for Linux CI) — dropping renames every chunk once — cost if wrong: none.
Ruling: M12 move starOctreeOfRows to tests/helpers/octree/ — it is a builder, not a literal.
Fix round D6 sonnet BASE 0a900dfe0 running (I1–I5, M1–M10, M12, safe-deletes).
CI on 0a900dfe0: 13 pass, 1 fail = 'Workers Builds: cosmomap' (Cloudflare service from the CosmoMap rename setup; first appears now, absent on #1267–#1269; 'Workers Builds: skymap' passes) — not caused by this branch; flag to owner.
D6 fix round (sonnet): c4c1ead0a docs, e2c97b0d1 test, 77608535f refactor; cargo 50 pass, fixtures unchanged. Pushed.
User: sees missing + double bright stars in the shots → T12 sync HELD; diagnosis agent (opus) running → dedup-diagnosis.md. CI on 77608535f settled.
Diagnosis (opus, 114 tool uses): dedup bake correct — 181 were doubles (85 famous HIP rows + famous body; 96 Gaia+HIP). 4 doubles remain (η Cas 30.1″, η Sgr 1.03 mag, β Lep xmatch miss, VY CMa no gaiaDr3). Toggle gap: Famous Star off hides 85 brightest. Ask GdFA open (doubles fix, toggle, dead crossmatch half, sync, dust fact).
Owner answers (GdFA): 1 = B1+B2+B3 (gap 40″/1.2 mag, crossmatched-star gap check for β Lep, VY CMa gaiaDr3 seed id); 2 = accept toggle gap, backlog runtime masking; 3 = keep crossmatch half of famous_gaia_subtraction as guard; 4 = bake + sync after the CONTROLLER's fresh before/after check (no second owner look); 5 = fix stale dust facts here.
D7 sonnet BASE 77608535f running (B1 B2 B3 + dust facts + backlog item)
Owner: Rust files must follow conventions (file size, neat structure) — new Rust convention + ratchet tests. Ask uVgG open (limits, structure, ratchet, cloud-bake-rs, packaging). Measurements: scratchpad/rs_stats.py.
D7 (sonnet): 4978b35e7 feat B1+B2+B3, afa244206 docs dust facts (+ starLuminositySolar header), f7d1f834c backlog runtime masking. cargo 51 pass, fixtures unchanged. Bake t13-out running.
T13 bake (t13-out): famous 119→120 (VY CMa), gap 96→99 (η Cas, η Sgr, β Lep) — exactly the 4 targeted, the wider window swept nothing else; stars 16,815,012; 882 chunks.
Controller check PASS: pinned-clock pairs (pair.sh, p-*-{before,after}.jpg) — differences only at the diagnosed extra copies; Orion double at (284,172) now single. (Earlier unpinned reshoot looked noisy: clock drift, not data.)
Pushed f7d1f834c. Next: bake into main public/data, build-data-manifest in main, sync-r2-secure.
Main bake done (index = t13, stars.fc24d124.bin after manifest); build-data-manifest in main: 194 entries, only star-catalog/v2/stars.bin changed. sync-r2-secure running (dry-run preflight clean).
R2 sync DONE: manifest on R2 names star-catalog/v2/stars.fc24d124.bin; index 200 (254,102 B), chunk 9-4.267a150d 200. Purged 8 CDN entries. Production (main code) now draws the dedup bake.
star-catalog/v1/ on R2: still named by main's manifest (main code keeps the v1 family) — delete only AFTER merge + a manifest rebuild; list then for the owner.
Task 12: complete (0a900dfe0 + 4978b35e7 doubles fix; bake + sync done). Open: ask uVgG (Rust conventions).

## Rust conventions (ask uVgG answered 2026-12-26: 250 code lines / tests>150 to tests.rs; stage folders input/ octree/ js/ constellations/, main.rs CLI only; ratchet test + fmt/clippy CI; cloud-bake-rs refactored in THIS PR too; own commits after the doubles fix)
Plan Tasks 13-16 added (b8479bfb6). Ruling: D8=T13+T14 (sonnet), D9=T15 (sonnet), D10=T16 (sonnet), each task-reviewed — cost if wrong: extra orientation turns.
D8 dispatched, BASE b8479bfb6, agent a6f615201c27dc467, report task-13-14-report.md. Next: review package b8479bfb6..HEAD, task review (opus), then D9.
Then: feature-done, DoD smoke, restore wt public/data symlinks, PR body D7/t13 stats, ready, [Merge #1270] button; after merge list star-catalog/v1 R2 objects, /wt-close.
D8 DONE_WITH_CONCERNS: 6c6f5617de fmt, 702253e72f clippy+CI gate, b791398d55 rule+ratchet (debt R1 9, R2 3, R3 4, R4 both src, R5 both main.rs). Review dispatched (opus, agent a4d26bbed8d702873) -> review-t13-t14.md.
Review T13+T14: spec FAIL, quality needs fixes (I1 test cut not last, I2 tests.rs counted as prod, I3 floating toolchain). Ruling: too_many_arguments allow on build_population stays until T15 replaces it with an input struct — cost if wrong: one allow line. Ruling: pin CI to 1.98.1 + rust-version in Cargo.toml — cost if wrong: manual bump on toolchain upgrades.
Task 13-14: minor (deferred): GaiaChunk doc parenthetical wording (population.rs:21); duplicate why-comment format.rs:80 vs :98; headerLines treats leading /// item doc as header.
Fix round 1 sent to a6f615201c27dc467 (I1-I3 + minors walkFiles, R5 allowlist, js_math allow narrowing, R3 why). FIX_BASE b791398d55.
Fix round 1 done: 2e84d2126d (I1-I3 + minors; js_math allow kept module-wide with reason). Scoped re-review dispatched (sonnet, ac8889ef9cf1eb7ac) -> rereview-t13-t14.md. task-15-brief.md prepared.
Re-review: I1-I3 + minors ADDRESSED, no new breakage. Task 13-14: fix round 1/5 (3 addressed, 0 open; commits b791398..2e84d21).
Task 13: complete (commits b8479bf..702253e, review clean after round 1)
Task 14: complete (commits 702253e..2e84d21, review clean after round 1)
Task 13-14: minor (deferred): rust-version not kept in step with the pinned CI toolchain (by design: minimum vs pin).
Pushed 34e0fc3d73 (CI watch b0enh04j1). D9 (Task 15) dispatched: BASE 34e0fc3d73, sonnet agent adad02d69bac9b20a, report task-15-report.md. Next: review package 34e0fc3..HEAD, task review (opus), then D10 (Task 16).
D9 DONE_WITH_CONCERNS: aaa6a8c7a7 folders, 572c93b8f0 splits + PopulationInputs, 1f136070fd main.rs CLI-only (cli.rs, bake.rs). Deviations: fixtures.rs in octree/, octree/wire/ for format/encode/hash, js/math.rs + js/json.rs; count_clamps extracted; resolve_vertex keeps too_many_arguments allow.
Ruling: the plan's 'seeded digest 74b2a69f' test no longer exists (deleted in 77608535fa with the TS-parity tests); byte proof = fixtures golden test + a controller full bake (t15-out) diffed against t13-out (the R2-synced bake) — cost if wrong: none.
Review T15 dispatched (opus, aa5f024e70d9bc9ca) -> review-t15.md. Full bake t15-out running (bm2csgsi4, log t15-bake.log); then diff -rq t13-out t15-out.
T15 full bake: t15-out vs t13-out diff -rq: only manifest.json differs (copied from main at prep time; main's manifest was rebuilt after the t13 sync) — index, 882 chunks, constellations.json byte-identical. 81.6s build.
Review T15: spec OK; quality needs fixes — Important: stale pointers (build.rs:1, population.rs:75, backlog cluster-member-star-distances :24/:165, science.md link text). ⚠️ bake.rs untested: closed by the t15-out full bake. Fix round 1 sent to adad02d69bac9b20a with minors 1-6 (snap.rs, header, README seeded_input, drop Copy, tests.rs:434, resolve_vertex struct). FIX_BASE 1f136070fd.
Task 15: minor (deferred): research note 02-data.md:58 stale main.rs mention (dated note, left); bare dust.rs/content_hash.rs mentions still resolve (left).
OWNER RULING 2026-12-26: cloud-bake-rs restructure goes in its OWN PR (reverses uVgG #4). Task 16 dropped from plan; backlog line + docs/backlog/2026-12-26-cloud-bake-rs-file-shape.md (08ae09e555). cloud-bake-rs debt rows stay. Next after T15 fix round + re-review: tick T15, push, /feature-done.
T15 fix round 1 done: 9825efc238 (pointers, snap.rs, SkyVertex). Re-review dispatched (sonnet, ab952df28d3e22d83) -> rereview-t15.md. Full bake t15b-out running (bf27mg1uu) to re-prove bytes after the resolve_vertex regroup; diff vs t13-out.
t15b-out (HEAD 9825efc238) vs t13-out: only manifest.json differs (prep copy) — stars + constellations byte-identical.
Re-review T15: all ADDRESSED, no new breakage. Task 15: fix round 1/5 (1 addressed + 6 minors, 0 open; commits 1f13607..9825efc).
Task 15: complete (commits 34e0fc3..9825efc, review clean after round 1; bytes proven by fixtures golden + t15b full bake).
Ruling: no second whole-branch final review for T13-T15 — each task reviewed by opus/sonnet with byte proof; /feature-done's deletion-audit covers the branch — cost if wrong: a cross-task finding surfaces later.
feature-done audit: npm test 14218 pass / 1 skipped (2279 files); typecheck clean; 0 new TODOs; DoD deliverables present, Gone list verified absent. Smoke on :5174 (R2-equal bake): default boot draws stars; focus=star-betelgeuse focuses + card; focus=star-eta-carinae (2.3 kpc) streams the field; only console error = SDSS cutout 404 outside footprint (eta Car thumbnail, unrelated). Shots scratchpad/shots/smoke-*.jpg. Deletion audit dispatched (opus a05c3a02c1aa5cfe7) -> deletion-audit.md. CI watch btc8x12ky.
Deletion audit: branch net -3035; safe-now S1-S18 (~-43) dispatched to sonnet a36130a9d33214a24 (report safe-now-report.md); needs-ruling A-D asked in dash (ask GHQ4): A fixtures subcommand, B stdout JSON, C LUT test, D eqToGal. After both: apply rulings (small commit), then completion moves (plan+spec to completed/, ledger archive), push, PR body, ready, merge button.
Safe-now bin applied: cc8e394844 (-40 net, all 18; cargo 50 pass incl. golden, fixtures unchanged). Waiting on ask GHQ4.
Rulings A-C applied: 201cb20dda (-44; fixtures subcommand gone, fixtures.rs + seeded_input.rs now #[cfg(test)]; stdout JSON gone; LUT test clamp-only). D left. feature-done READY -> completion moves next.
feature-done READY: plan + spec moved to completed/, ledger archived as docs/superpowers/plans/completed/2026-12-25-stars-rs-v2-port.ledger.md. Next: push, PR body (scratchpad/pr-body.md), gh pr ready, [Merge #1270] button. After merge: list star-catalog/v1 R2 objects after main manifest rebuild; /wt-close; restore nothing (worktree removed).
