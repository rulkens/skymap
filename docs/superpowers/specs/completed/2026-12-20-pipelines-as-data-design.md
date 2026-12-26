# Pipelines as data

Successor to [async pipelines](completed/2026-12-20-async-pipelines-design.md), whose prep (async seams, #1228) has
landed. That spec's factory step ("`await Promise.all(create*PipelineAsync)` in ~90 factories") is
replaced by this one: each pipeline site converts once, from inline device calls to a spec, and the
async compile comes with it. The decision is recorded in [ADR 0018](../../adrs/0018-pipelines-are-data.md).

## Problem

1. **The splash freezes** for about 4 s on a mid-range phone. Every pipeline compiles synchronously on
   the GPU process's main thread. Evidence and baseline: the async-pipelines spec, "Problem" and
   "Evidence for the fix".
2. **Descriptors are code, not data.** Each of ~73 files interleaves descriptor fields with device calls:

   ```ts
   const pipeline = device.createRenderPipeline({
     layout: device.createPipelineLayout({ bindGroupLayouts: [device.createBindGroupLayout({…})] }),
     vertex: { module: createShaderModuleWithDevLog(device, code, 'letterbox'), entryPoint: 'vs' },
     …
   });
   ```

   Nothing can be read, compared or tested without a device, and turning these calls async site by site
   would touch every file twice.

## Design

A pipeline is a plain value (a spec). One module turns specs into device objects. Every factory awaits it.

### Spec types (`packages/shared/src/@types/rendering/pipelines/`, one type per file)

```ts
type ShaderSource = { readonly label: string; readonly code: string };
type StageSpec = {
  readonly module: ShaderSource;
  readonly entryPoint: string;
  readonly constants?: Readonly<Record<string, number>>;
};
type BindGroupLayoutSpec = {
  readonly label: string;
  readonly entries: readonly GPUBindGroupLayoutEntry[];
  readonly __brand: 'BindGroupLayoutSpec'; // only bindGroupLayoutSpec() makes one, see the guard below
};
type PipelineLayoutSpec = readonly BindGroupLayoutSpec[];
type RenderPipelineSpec = Omit<GPURenderPipelineDescriptor, 'layout' | 'vertex' | 'fragment'> & {
  readonly label: string;
  readonly layout: PipelineLayoutSpec;
  readonly vertex: StageSpec & { readonly buffers?: readonly GPUVertexBufferLayout[] };
  readonly fragment?: StageSpec & { readonly targets: readonly (GPUColorTargetState | null)[] };
};
type ComputePipelineSpec = { readonly label: string; readonly layout: PipelineLayoutSpec; readonly compute: StageSpec };
```

Leaf WebGPU types (blend, depth-stencil, primitive, vertex layouts, layout entries) are used as they are.

### Materialiser (`packages/shared/src/services/gpu/pipelines/`, one function per file)

```ts
function renderPipeline(device: GPUDevice, spec: RenderPipelineSpec): Promise<GPURenderPipeline>;
function computePipeline(device: GPUDevice, spec: ComputePipelineSpec): Promise<GPUComputePipeline>;
function bindGroupLayout(device: GPUDevice, spec: BindGroupLayoutSpec): GPUBindGroupLayout;
function bindGroupLayoutSpec(label: string, entries: readonly GPUBindGroupLayoutEntry[]): BindGroupLayoutSpec; // module level only
```

- `renderPipeline` and `computePipeline` call `create*PipelineAsync`. They are the only callers of it.
- `bindGroupLayout` is synchronous and cached in a `WeakMap<GPUDevice, WeakMap<BindGroupLayoutSpec,
  GPUBindGroupLayout>>`. The cache avoids duplicate objects. Correctness does not depend on it: WebGPU
  accepts any explicit layout with equal entries (probed 2026-12-20, Chromium). What correctness does
  depend on is one source of entries per layout, guarded below.
- Shader modules are cached the same way, keyed by the `ShaderSource` object, and are created through
  `createShaderModuleWithDevLog` (`shaderCompileLogger.ts:25`), so the dev compile log keeps working.
- Pipelines are not cached: Dawn already reuses identical descriptors (measured: neutral).
- A pipeline layout is built from the `BindGroupLayoutSpec[]` through `bindGroupLayout`. `'auto'` is not
  legal: ESLint bans it (see the guard below).
- `lazyCompile(label, build, wake)` defers a pipeline set the boot pose never draws to its first use.
  The frame planner calls `get()`, which starts the build and returns `null` until it lands; the owning
  row votes `loading` while `pending`, and `wake` (the scheduler's `requestRender`) re-arms the render
  loop when the build resolves. A failed build logs once and is not retried.

### Spec files

Built as: each pipeline is one file in the renderer's `render/pipelines/` (`<name>Pipeline.ts`), a
const, or a function taking one named options object where a value differs per instance (target
format, constants, variant). The old sibling `<renderer>Pipelines.ts` files are gone; the shape, and
why the renderer is data, are in [ADR 0018](../../adrs/0018-pipelines-are-data.md) and
`.claude/rules/renderers.md`.

- A spec function returns a fresh object; the pipeline cache keys specs by content (`specKey`), so
  equal specs compile once. `ShaderSource` and `BindGroupLayoutSpec` are module-level consts (the
  shader-module and layout caches key on them, and one const is one source of entries).
- The renderer declares them in `specs`, `ready()` compiles them when a row first asks, and a frame
  function reads `ready.pipelines.<key>`. Nothing awaits a pipeline in a factory.
- The 9 variant helpers (for example `starCatalogRenderer.ts` `makePipeline` and the 7 in
  `createFieldPipelines.ts`) became spec functions or spec keys (`back` / `front`).

### Shared layouts

`createFadeUniformsBgl`, `createSourceUniformsBgl` and `createFocusUniformsBgl`
(`src/services/gpu/bindGroupLayouts/`) become `FADE_UNIFORMS_LAYOUT`, `SOURCE_UNIFORMS_LAYOUT` and
`FOCUS_UNIFORMS_LAYOUT` consts, each built with `bindGroupLayoutSpec(…)`.

- `fadeBgl`, `sourceBgl` and `focusBgl` leave `EngineGpuHandles`, `LayerCoreDeps`,
  `GpuHandleConstructDeps` and `initGpu.ts:67-69`.
- Their 33 readers name the spec: in a pipeline's layout, or `bindGroupLayout(device, FOCUS_UNIFORMS_LAYOUT)`
  when building a bind group.
- The branded `FadeUniformsBgl` / `SourceUniformsBgl` / `FocusUniformsBgl` types go. The spec const is the
  brand.

### Runtime helpers

`generateMipChain` (5 callers, on texture arrival) and `prefilterCubeGgx` (cubemap capture) build a
pipeline at call time today. Each takes its compiled pipeline as an argument instead. The owner awaits
it at construction:

- the body renderers compile `mipChainPipeline(format)`;
- the cubemap capture's owner compiles the prefilter pipeline.

Call sites stay synchronous.

### Compositor

`compositor.ts:190-205` compiles on a cache miss inside `draw`. Instead, `createCompositor` becomes
async. It compiles the frame program's reachable keys up front, not the full product: each composite
step's (blend, destination format), plus `replace` for each copy step, derived from `MAX_PROGRAM` against
the composed render-target rows. A tone-mapped step also gets its film variant.

- On a swap-format change it becomes one of the `rebuildOnSwapFormat` rows.
- `draw` only looks keys up.
- A test asserts that every composite step of the default frame program finds its key.

### Layout-compatibility guard

`setBindGroup` fails WebGPU validation when the bind group's layout and the pipeline's layout at that
index have different entries, for example a hand copy of `FOCUS_UNIFORMS_LAYOUT` that drifted
(probed 2026-12-20, Chromium). Today that is a console warning on the first frame that nothing fails
on. Four guards:

1. **Layout specs are consts at module level.** An ESLint `no-restricted-syntax` rule bans the
   `bindGroupLayoutSpec(…)` constructor inside any function (`:function CallExpression[callee.name=
   'bindGroupLayoutSpec']`). The constructor is the only way to get the branded `BindGroupLayoutSpec`
   type, so an inline object literal is a type error. A spec function names a layout and never builds
   one.
2. **No `'auto'`.** `PipelineLayoutSpec` has no `'auto'` member, and the same ESLint block bans
   `layout: 'auto'` and `.getBindGroupLayout(…)` in `src/**`, `packages/shared/src/**`, `tools/**` and
   `packages/mcpm-workbench/src/**`. The materialiser is the only exception.
3. **The shared test device checks compatibility.** `tests/helpers/gpu/fakeGpuDevice.ts` (which replaces
   the 53 hand-written mocks) records each pipeline's layout and each bind group's layout. Its pass
   encoder's `setBindGroup` throws unless the entries are equal. At pipeline creation it also checks
   the layouts against the linked WGSL (`checkLayoutAgainstWgsl`): each declared entry's kind must
   match its declaration, and every declaration the code references needs an entry. A layout may be
   a superset, because the WESL linker tree-shakes unused declarations. Every renderer test that
   creates a pipeline or draws then enforces this in CI.
4. **Validation errors are loud in dev.** `initGpu` adds a `device` `uncapturederror` listener. It logs
   `console.error` with the error message, which names the labelled pipeline and layout. Every spec
   carries a required `label`.

### Ratchet

An ESLint `no-restricted-syntax` rule in `eslint.config.js` bans these member calls outside
`packages/shared/src/services/gpu/pipelines/` and `shaderCompileLogger.ts`:

- `createRenderPipeline`, `createRenderPipelineAsync`
- `createComputePipeline`, `createComputePipelineAsync`
- `createShaderModule`, `createBindGroupLayout`, `createPipelineLayout`

The dev tools (`tools/**`, `packages/mcpm-workbench/src/**`) are under the same ban (Task 18): one way
to build a pipeline, wherever it runs.

### Unchanged from the async-pipelines design

Async `GpuHandleRow.construct` and `Layer.create`, `Promise.all` over rows and layers, and
`applySwapFormat` building first and then swapping, with the stale-format check. Readiness needs no new
concept.

## Ground preparation

Produced by `refactor-ground`; checkpoint shown and signed off 2026-12-20 (page:
`.superpowers/sdd/pipelines-as-data/ground-check.html`). A from-scratch design agreed with the sketch.

Owner rulings:

- the materialiser takes `device`, with caches per device;
- bind groups use `bindGroupLayout` identity;
- spec files are siblings (built later as `render/pipelines/`);
- packaging: a prep PR, then one migration PR.

Counts come from `rg` over `src` and `packages/shared/src`, tests excluded:

- `createRenderPipeline(`: 75 lines in 58 files
- `createComputePipeline(`: 29 lines in 16 files
- `createBindGroupLayout(`: 75 lines
- `createPipelineLayout(`: 69 lines
- module creation: 131 lines
- union of all of the above: 73 files

| touchpoint | verdict | joint |
| --- | --- | --- |
| spec types + materialiser | contract (new) | prep 1 |
| fade / focus / source layouts threaded through deps | bolt-on: one object passed through 3 dep types | prep 2: layout spec consts, deps fields removed |
| 73 pipeline files | growth | spec files in `render/pipelines/`; the renderer declares them |
| compositor draw-time cache | bolt-on: a sync create inside `draw` | migration: async prewarm, swap-format row |
| `generateMipChain`, `prefilterCubeGgx` | bolt-on: a sync create at call time | migration: pipeline passed in |
| 53 test files hand-mocking `createRenderPipeline` | growth | one shared fake device in `tests/helpers/gpu/`, which checks layout compatibility |
| layout compatibility (drifted copies) | unguarded today: a console warning only | prep 1: branded constructor + lint; migration: fake device check, `uncapturederror` listener |

**Prep PR**, with no behaviour change:

1. The materialiser and spec types, with no callers yet, plus `bindGroupLayoutSpec` and its
   module-level ESLint rule.
2. The shared layouts become specs and leave the deps. The materialiser's `bindGroupLayout` supplies
   identity. Their pipelines may still create synchronously.

**Left alone:**

- No registry of all specs, no builder DSL, no hash dedupe.

## Success criteria

Measured with `npm run phone -- boot --url <preview>`, cold, same phone, against the baseline (fcp 0.52 ·
Explore enabled 1.15 · freeze 4.02 s · Earth textures 5.73 · ready 8.02):

- the longest gap between frames during boot is under 500 ms;
- Earth textures are requested before 2.5 s;
- `__cosmomap.ready` is no later than the baseline;
- on desktop, an HDR on/off/rapid toggle switches format with no validation errors, and the frame looks
  unchanged (`npm run shot` at a default pose, before and after);
- the ESLint rules pass: no device create call remains outside the materialiser, and no layout spec is
  built inside a function;
- a renderer test that binds a drifted layout copy, fails against the fake device.

## Out of scope

Device-loss recovery.

### Rows declare renderers

A pass names its renderers (`drawRenderers`, `pickRenderers`, a compute's `encodeRenderers`) as a
named record, never pipelines, and receives them ready. A renderer shared by several rows is declared
whole by each row: there are no facets and no per-row subsets.
