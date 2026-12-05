---
paths:
  - "src/**/*.{ts,tsx}"
  - "packages/shared/src/**/*.{ts,tsx}"
  - "packages/mcpm-workbench/**/*.{ts,tsx}"
  - "tools/**/*.ts"
---

**One symbol per file** in `utils/` and `@types/` (`src/`, `packages/shared/src/`, `packages/mcpm-workbench/` and `tools/` alike): one function per `utils/` file, one type per `@types/` file, filename = the symbol's name (a constant's file spells it in camelCase, see below); a generic helper growing inside another file gets extracted to `utils/<area>/<fn>.ts` with a focused test. Deep relative imports, no barrels. Types never live inline in implementation files (a React component's own `<Name>Props` is the one exception); inside a Layer, its own `@types/` folder is this convention's home for the Layer's own contract types (e.g. `src/layers/galaxyCatalog/@types/GalaxyCatalogRuntime.ts`), while types shared with core or with a sibling subsystem still live under `src/@types/` (or `packages/shared/src/@types/` when a tool app needs them too). Under `tools/`, a tool app owns its types in `tools/<tool>/@types/` (the same pattern; a tool app that is a package, like `packages/mcpm-workbench/`, in its own `@types/`) and shared-helper types live in `tools/@types/<area>/` (the `src/@types/` analogue) — never loose beside the implementation. An `@types/` folder is sub-foldered by concern, with the concern names of the source folders it serves (`src/@types/<area>/`; the workbench's `packages/mcpm-workbench/@types/<concern>/`).
