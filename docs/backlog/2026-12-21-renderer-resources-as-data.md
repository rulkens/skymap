# Renderer resources as data

**Readiness:** `needs-design` · follow-up to #1232 (pipelines as data), owner ruling 2026-12-21. Merges the earlier "renderer resource helpers" item.

## Problem

After #1232, a renderer declares its pipelines (`defineRenderer({ specs, frame: { draw(pass, pipelines, …) } })`), but its other GPU resources are still hand-built inside the factory. `createEarthRenderer` spends about 300 lines on five buffers, a sampler, two texture layers and a bind group before its definition. `destroy` is a hand-kept list.

## Shape

```ts
return defineRenderer({
  label: 'earthRenderer',
  specs,
  resources: {
    uniforms: uniformBuffer(EARTH_SURFACE_UNIFORM_BYTES),
    sampler: EQUIRECT_MAP_SAMPLER,
    mesh: meshBuffers(() => concatCubeSphereFaces(CUBESPHERE_FACE_RESOLUTION)),
  },
  maps,                                   // createBodyMapLayers(...), exposed instead of 5 forwarding setters
  frame: { draw(pass, pipelines, { uniforms, mesh }, data, mirrored) { … } },
});
```

| resource | approach |
| --- | --- |
| samplers | descriptor consts, per-device cache (absorbs "Samplers as spec consts") |
| fixed-size buffers | `uniformBuffer(bytes)` / `storageBuffer(bytes)` specs |
| mesh buffers | `meshBuffers(builder)`: vbo/ibo + `drawIndexed` |
| texture layers | `createBodyMapLayers` (placeholder under committed, mips); shared with `texturedBodyRenderer`; callers `bodyTextureSlots`, `bodyTextureAtlasSlot` use `renderer.maps` |
| bind groups | stay code; see "Typed bind groups checked against the layout spec" |
| destroy | derived from `resources` (+ `maps`) |

## Open

Whether `resources` reach frame methods as a third bound argument or by closure; whether textures with tier-dependent sizes (sky-view LUT) fit `resources` or stay state.
