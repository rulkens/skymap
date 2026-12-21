---
paths:
  - "src/**/render/**/*.ts"
  - "src/services/gpu/renderers/**/*.ts"
  - "src/**/*Renderer.ts"
  - "src/**/passes/**/*.ts"
  - "src/**/computes/**/*.ts"
---

**A renderer is data; drawing is functions** (owner rulings 2026-12-21, ADR 0018). No class-like renderers: no closure holding private state, no methods, no `let` in a factory.

- **The value**: `create<X>Renderer(device, opts)` returns `{ label, device, specs, resources }`. `specs` is the named record of every pipeline it draws with, declared once, keys named for the variant (`back`/`front`). `resources` holds its GPU objects and scratch as visible fields. Teardown is `destroyRenderer(renderer)`, never a hand-kept list.
- **The functions**: drawing, dispatching and uploading are free functions, one per file (`drawEarth(pass, earth: Ready<EarthRenderer>, …)`, `setBodyMap(device, maps, kind, bitmap)`). A frame function gets `Ready<X>` (the value plus `pipelines`) and never calls `pipeline()`. GPU objects that change are fields of `resources`, changed only by named functions.
- **The file**: a `*Renderer.ts` holds its factory and nothing else. Helpers go to `utils/`, constants to `data/`, types to `@types/` (never a `type` nested inside a function). It reads top-down: a header saying what it draws, `specs`, `resources`.
- **Rows**: `drawRenderers` / `pickRenderers` / `encodeRenderers` return a named record (`{ earth: runtime.earth }`) and the method receives it ready. A row never names a spec and never reaches into `runtime`/`state.gpu` for a renderer. A renderer shared by several rows is declared whole by each row (no facets, no per-row subsets).
- **State**: a renderer holds GPU objects, caches derived purely from them, and scratch. App facts (what is loaded, which version, how many) come from the store or the asset slots. No call depends on another call having run first (`beginFrame` then `drawTrail`): one function per operation.
- **Specs**: built once at create, never per frame. Spec functions take named options (`earthPipelineSpec({ ...opts, cullMode: 'back' })`).

Enforced by `serviceFilePurity.test.ts` (renderer files, empty allowlist) and `noInlineTypes.test.ts` (any depth). Worked example: `src/layers/body/earth/render/earthRenderer.ts` + `drawEarth.ts`.
