# ADR 0018 — Pipelines Are Data, Compiled Asynchronously by One Materialiser

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decision-makers:** Alexander Rulkens (with Claude)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** spec `docs/superpowers/specs/completed/2026-12-20-pipelines-as-data-design.md` · plan
  `docs/superpowers/plans/completed/2026-12-20-pipelines-as-data.md` · materialiser
  `packages/shared/src/services/gpu/pipelines/` · fake device `tests/helpers/gpu/fakeGpuDevice.ts` ·
  [ADR 0017](0017-shared-leaf-package.md) (where the materialiser lives)

## Context

On a mid-range Android phone the splash froze for about 4 s (from 1.06 s to 5.08 s into a cold boot),
and Earth's textures were not requested until 5.73 s. A trace put the freeze on Chrome's GPU main thread:
every renderer factory called `device.createRenderPipeline` / `createComputePipeline` synchronously,
and each call blocks that thread until Dawn has compiled the shader.

Making the calls async (`create*PipelineAsync`, compiled on Dawn's worker threads) was the fix, but each
pipeline site was hand-built in its renderer: shader modules, bind-group layouts and pipeline layouts
created inline, many with `layout: 'auto'` plus `getBindGroupLayout(i)`. That shape had two problems.

- **Layouts could not be shared safely.** WebGPU accepts a bind group on a pipeline when the layouts'
  entries are equal. `'auto'` layouts are the exception: such a pipeline accepts only the layout objects
  it inferred itself. A probe in headless Chromium showed both cases, and several renderers shared
  `'auto'`-derived layouts by object identity, which works only by accident.
- **Nothing could be checked.** A layout written inside a factory can only be validated by running the
  factory on a real GPU. Hand-mocked devices in 53 tests accepted anything.

## Decision

**Every pipeline is described by module-level data and built by one async materialiser. No other code
creates a pipeline, shader module or layout.**

- **Specs.** Each pipeline is one file under its renderer's `render/pipelines/` (`earthPipeline.ts`,
  a function of named options such as `{ cullMode }`); each layout is one file under `render/layouts/`.
  Bind-group layouts are `bindGroupLayoutSpec(…)` consts, branded and frozen; shader sources are
  `{ label, code }` objects that come straight from the `?static` import.
- **Materialiser.** `compilePipeline(device, spec)` is the only caller of `create*PipelineAsync`
  (through `renderPipeline` / `computePipeline`). It starts a compile on first ask and shares it with
  every later caller; compiles are cached per device, keyed by the spec's content (`specKey`, so a
  spec function may build a fresh object per call), and a failure logs once and is not retried.
  Shader modules and layouts are keyed by their module-level const. A bind group takes its layout
  from `bindGroupLayout(device, SPEC)`, never from a pipeline.
- **Renderers are data, drawing is functions** (owner rulings 2026-12-21). A renderer is a plain
  value, not a closure with methods and private state:
  - **One constructor.** `createRenderer(device, rendererDef({ label, specs, resources }))` is the
    only maker of a `Renderer` (`{ label, device, specs, resources }`, branded). `rendererDef`
    refuses any other key. `specs` is the named record of every pipeline the renderer can draw with,
    built once at create; `resources` is a record of `ResourceSpec`s that `createRenderer` replaces
    with GPU objects. The kinds are listed in `src/@types/rendering/resources/`; see
    `.claude/desk/resource-kinds.md` for the pending consolidation.
  - **Rows declare named renderer records, the executor compiles.** A pass returns
    `drawRenderers: () => ({ earth: runtime.earth })` (likewise `pickRenderers`, a compute row's
    `encodeRenderers`). On first use `ready()` starts compiling every spec of each declared
    renderer, and the row is skipped (the frame votes `loading`) until all are done. Then the row's
    function receives `Ready<D>`: the renderer plus `pipelines`. Only `ready()` makes one, so a
    frame function cannot be handed an uncompiled renderer and never calls `pipeline()` itself. A
    row never names a spec, and a renderer serving several rows is declared whole by each (no facets).
  - **Drawing is functions.** Draws, dispatches and uploads are free functions, one per file,
    typed `DrawFn` (`draw/`), `DispatchFn` (`dispatch/`) and `JobFn` (`jobs/`). They take the
    renderer as their first data argument: `drawEarth(pass, earth: Ready<EarthDef>, uniforms, mirrored)`.
  - **A resource that changes holds its current GPU object in its value** (`BodyMapLayers.committed`,
    a `BufferSlot`), and only its named setter swaps it (`setBodyMap`, `ensureBufferBytes`).
  - **Uniform and instance layouts come from the shader.** The `?static` WESL import carries each
    struct's layout (`shader.structs.X.uniform`, computed by the WGSL alignment rules).
    `writeUniforms(layout, target, values)` and `writeInstances(layout, target, columns)` write
    named fields at those offsets, so a hand-packed offset table cannot drift from the WGSL.
  - **Teardown** is `destroyRenderer(renderer)`: it destroys every buffer, texture and query set
    reachable from `resources`.
  - **Where it lives.** The folder shape (`render/`, `draw/`, `dispatch/`, `jobs/`, `pipelines/`,
    `layouts/`, `data/`, `utils/`, `@types/`) is in `.claude/rules/renderers.md`; the worked
    example is Earth (`src/layers/body/earth/`).
- **Explicit layouts only.** `'auto'` is not a legal layout.
- **When pipelines compile.** On a renderer's first use: the executor asks every renderer a row
  declares, so all of a renderer's specs compile in parallel on worker threads, and the row draws
  nothing (the frame votes `loading`) until they land. A renderer a row does not declare yet (an
  overlay that is off) compiles nothing.
- **Scope.** The app, `packages/shared`, the dev tools under `tools/` and `packages/mcpm-workbench`.

**Guards.**
- An ESLint `no-restricted-syntax` ban on the raw create calls, on `layout: 'auto'`, on
  `getBindGroupLayout` and on `bindGroupLayoutSpec` inside a function. It applies everywhere except the
  materialiser.
- The shared fake device enforces WebGPU's layout-compatibility rule in `setBindGroup`. At pipeline
  creation it also checks each layout against the bindings the linked WGSL declares: each entry's kind
  must match its declaration, and every binding the shader uses must have an entry.
- Every spec has a required `label`, and `initGpu` installs an `uncapturederror` listener in every build.

**Not decided here:** device-loss recovery, typed bind-group resources, choosing specs by device
capability, and samplers as specs (the last three are backlog items).

## Alternatives rejected

- **Async calls in place, with no specs.** This removes the freeze but keeps the `'auto'` sharing trap and
  leaves layouts untestable.
- **Lazy compilation per pass, everywhere.** The first visible frame would then wait on compiles. It is
  kept only for pipelines that are not used at boot.
- **A class-like `defineRenderer`** (a closure with bound methods and private `let` state; owner
  ruling 2026-12-21). It hid state the next reader had to trace, could not be checked without a
  device, and each method was a second way to say what a function says. Replaced by plain data plus
  free functions.
- **Per-row facets** (a renderer hands each row a sub-view naming the specs that row needs). Two
  ways to declare a renderer, and a facet's spec list drifts from the draw that uses it. A renderer
  that serves rows with different needs is split instead (see Consequences).
- **A registry of all specs, or a builder DSL.** Nothing needs the whole set at once, and a DSL is a second
  language for what `GPURenderPipelineDescriptor` already says.
- **Keeping `'auto'` where a layout is used by one pipeline only.** That makes two ways to declare a layout,
  and the WGSL check can't see an inferred layout.

## Consequences

### Positive

- Pipeline compilation leaves the GPU main thread. The phone boot numbers are in the plan's Task 11.
- A drifted or mismatched layout fails a unit test in CI, not only on a real GPU.
- A shader imported by two renderers compiles once per device, and so does a pipeline whose spec two
  callers build separately: no memoising of spec functions.

### Negative

- A renderer serving several rows makes every row wait for all of its specs. A variant wanted only
  lazily is its own renderer (compositor variants, bloom film, orbit impostor, volume levels).
- Renderer and layer factories are async, and so are the engine phases that build them.
- A layout is written out by hand, binding by binding, where `'auto'` once inferred it.
- The fake device's WGSL check does not cover stage visibility, which needs call-graph reachability.
  Visibility errors still show up only on a real GPU.
- A spec built per frame pays a key walk per fresh object; hold such a spec in a module const.

### Neutral / forward-looking

- Because specs are data, typed bind groups and capability-selected specs (backlog) can each be added at
  one place.

## References

- Prep PR #1229 (materialiser, fake device, ESLint ratchet); async seams #1228; phone boot tool #1226.
- Superseded design: `docs/superpowers/specs/completed/2026-12-20-async-pipelines-design.md`.
