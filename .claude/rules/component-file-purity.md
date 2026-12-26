---
paths:
  - "packages/website/src/**/*.{ts,tsx}"
  - "packages/desktop/src/control/**/*.{ts,tsx}"
  - "packages/desktop/src/brand/**/*.{ts,tsx}"
---

**Website component and hook files hold only their component or hook** (owner rule, 2026-11-02): in `packages/website/src` and the desktop's `control/` and `brand/` pages a `<Name>.tsx` or `use<Name>.ts` declares itself and its `Props` and nothing else — module-level constants to `<Name>.constants.ts` beside it, helpers to `utils/<fn>.ts` (or a component file of their own when they render); `tests/conventions/componentFilePurity.test.ts` enforces it with no allowlist. The app's `src/` gets the same rule later.
