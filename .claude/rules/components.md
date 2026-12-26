---
paths:
  - "packages/mcpm-workbench/**/*.{ts,tsx}"
  - "src/components/**/*.{ts,tsx}"
  - "src/layers/**/*.{ts,tsx}"
  - "packages/shared/src/components/**/*.{ts,tsx}"
  - "packages/studio/**/*.{ts,tsx}"
---

**A one-constant file is `<camelCase>.constant.ts`** (owner rule, 2026-11-26): a file exporting a single constant is named for it in camelCase while the symbol keeps its SCREAMING_SNAKE name (`maxCatalogFileBytes.constant.ts` exports `MAX_CATALOG_FILE_BYTES`); inside a component folder constants sit in `data/` and functions in `utils/`, one per file. Applies to the MCPM workbench today; `tests/conventions/constantFileName.test.ts` enforces it per scope. An interim rule: the repo-wide goal is `<thing>.constants.ts`, constants grouped per thing (backlog "Constants files").

**Store wiring lives in containers** (owner rule, 2026-11-26): a component that touches the store (`useAppSelector`, `useAppDispatch`, `useAppStore`) is split into a props-only component and a `<Name>Container` in its tree's containers folder (the app's `src/components/containers/`, the workbench's `packages/mcpm-workbench/src/ui/containers/<concern>/`, the studio's `packages/studio/src/containers/<concern>/`) that selects, dispatches and renders it. `tests/conventions/storeBoundary.test.ts` enforces it per scope, the workbench and the studio with empty allowlists; adding a tree is one scope row. The app is not a scope yet.

**A component names its props `<Name>Props`** (owner rule, 2026-11-26): in `<Name>.tsx` the props type is `type <Name>Props = { … }`, never a bare `Props` or another `*Props` name, never an inline `{ … }` on the parameter. `tests/conventions/componentPropsName.test.ts` enforces it per scope (the workbench's `src/ui`, the app's `src/components` and `src/layers`, `packages/shared/src/components`, the studio's `packages/studio/src`); adding a tree is one scope row.
