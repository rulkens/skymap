# Phone boot: longest frame gap under 500 ms

**Readiness:** `needs-debug` · follow-up to #1232, owner ruling 2026-12-21 (accepted 1.5 s for the landing).

**Now.** Cold boot on the OnePlus (Brave), 3 runs: longest gap between frames 1.53 / 1.51 / 1.51 s, starting at 1.9–3.4 s (main before #1232: 2.99–5.82 s). Target from the pipelines-as-data plan: under 500 ms.

**Start.** `npm run phone -- boot --url <branch preview> --trace` and read what runs in the gap (`.phone/boot/<stamp>/trace.json`): pipeline compiles that are still synchronous, catalog parse, texture decode. Compare like for like against main's preview, never prod.
