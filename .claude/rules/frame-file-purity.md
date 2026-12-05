---
paths:
  - "src/services/engine/frame/**/*.ts"
  - "packages/desktop/src/main/**/*.ts"
  - "src/layers/**/passes/**/*.ts"
---

**Frame files declare only their own symbol**: files in `src/services/engine/frame/` (incl. `timing/`, `passes/`), every Layer's `passes/` folder and each desktop `main/<module>/` root export the one symbol they are named for and nothing else — helpers to `src/utils/` or `frame/` (desktop: the module's `utils/`), constants to `src/data/` (the module's `data/`); ratchet test `tests/conventions/serviceFilePurity.test.ts` allow-lists today's offenders and only ever shrinks.
