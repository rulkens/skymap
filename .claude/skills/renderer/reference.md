# Renderer file index (by thing you want to change)

Paths are the files a change touches. If a row is missing, add it when you find the answer the slow way.

| I want to change | Files |
| --- | --- |
| A body glint attribute | `services/gpu/shaders/bodies/bodyGlint/{io,vertex,fragment}.wesl`, `services/gpu/renderers/bodies/@types/BodyGlintDef.d.ts`, `.../render/bodyGlintRenderer.ts`, `.../render/draw/drawBodyGlints.ts`, `@types/rendering/BodyGlint.d.ts`, producers `utils/scene/bodyGlintsOf.ts` and `layers/blackHoles/markers/passes/blackHoleMarkerPass.ts` |
| An Earth uniform | struct `services/gpu/shaders/lib/sphere.wesl` (`EarthSurfaceUniforms`), values built in `layers/body/earth/passes/earthPass.ts`, constants `layers/body/surfaceTiles/format/data/earthSurfaceParams.ts`, written by `layers/body/earth/render/draw/drawEarth.ts`, fixture `tests/layers/body/earth/render/earthRenderer.test.ts` |
| Surface tiles (terrain) | `layers/body/surfaceTiles/` (`patch/` renderer + pass, `plan/`, `stream/`); shaders `services/gpu/shaders/bodies/surfaceTile/` |
| The ISM map fluid | `layers/milkyWay/field/ismMap/render/` (`dispatch/dispatchIsmMapFluid.ts` regrows `fluidStepIndex`), renderer `ismMapRenderer.ts` |
| Asteroid solve / dots | `layers/asteroids/kepler/` (solver, `jobs/uploadAsteroidRows.ts`), `layers/asteroids/points/passes/asteroidsPass.ts` |
| Satellite dots and their pick | `layers/satellites/points/{render,passes,utils}/`; pick stamp is `render/satellitePickRenderer.ts` into the overlay target |
| The selection ring | core: `services/gpu/renderers/selectionRing/`, row `services/engine/frame/passes/selectionRingPass.ts` (+ `near0SelectionRingPass.ts`) |
| Trails | `services/gpu/renderers/bodies/render/{orbitTrailRenderer,sampledTrailRenderer}.ts`, `uploadTrailGeometry.ts` (memo on `slot.uploaded`), rows `services/engine/frame/passes/{orbitTrailsPass,sampledTrailsPass}.ts` |
| Body pick ids | `utils/picking/sceneBodyPickId.ts`, `layers/body/selection/present/bodyCodeOf.ts`, `data/selectionEncoding` |
| What `pickTarget` means | `@types/engine/frame/ContentPass.d.ts` (`'overlay'` stamps a pass read ahead of every scene slab) |
| Draw order / pass names | `data/rendering/frameSections.ts`; `services/engine/frame/checkFrameOrder.ts` throws at boot for a pass no line names or one named twice |
| Bound-struct TS types | generated `@types/weslStructs.generated.d.ts` from `tools/wesl/writeStructTypes.ts` (`npm run wesl-types`) |
| A Layer's wiring | `layers/<layer>/{layer,create,destroy}.ts` and `@types/<Layer>Runtime.d.ts`; folder rules `src/layers/README.md` |
| A resource kind | `@types/rendering/resources/ResourceSpec.d.ts` union, `services/gpu/resources/createResource.ts` switch (a missing case is a compile error), `GpuOf.d.ts` row |
