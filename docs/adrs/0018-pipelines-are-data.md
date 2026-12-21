# ADR 0018 — Pipelines Are Data, Compiled Asynchronously by One Materialiser

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decision-makers:** Alexander Rulkens (with Claude)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** spec `docs/superpowers/specs/2026-12-20-pipelines-as-data-design.md` · plan
  `docs/superpowers/plans/2026-12-20-pipelines-as-data.md` · materialiser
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

- **Specs.** Each renderer has a sibling `<renderer>Pipelines.ts` (68 under `src/` and
  `packages/shared/src/`). Bind-group layouts are `bindGroupLayoutSpec(…)` consts, branded and frozen;
  shader sources are `{ label, code }` objects that come straight from the `?static` import.
- **Materialiser.** `renderPipeline(device, spec)` and `computePipeline(device, spec)` are async and are
  the only callers of `create*PipelineAsync`. Pipelines are cached per device, keyed by the spec's
  content (`specKey`, so a spec function may build a fresh object per call); shader modules and layouts
  are keyed by their module-level const. A bind group takes its layout from `bindGroupLayout(device, SPEC)`, never from a
  pipeline.
- **Renderers own their pipelines; rows name renderers.** `Renderer.pipelineSpecs` is built once at
  create. A pass declares `drawRenderers` (and `pickRenderers`, a compute `encodeRenderers`), and the
  executor derives readiness from them, so a row never repeats which pipelines its renderer fetches. A
  renderer serving several rows hands each a facet.
- **Explicit layouts only.** `'auto'` is not a legal layout.
- **When pipelines compile.** Boot-time renderers await their pipelines in parallel. A pipeline that is
  used only later is wrapped in `lazyCompile`: it starts compiling on first use, draws nothing while
  pending, and wakes the render loop when it resolves.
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
