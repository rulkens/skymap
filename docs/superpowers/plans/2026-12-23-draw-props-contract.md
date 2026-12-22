# Draw props contract

A pass row's `draw`, `drawPick`, `enabled` and `pickEnabled` each take one props object. What a row samples arrives as props typed from its own declaration, so `SlabView` says only where the pass draws. One PR, three commits. Signed off 2026-12-23.

## Ground preparation

None beyond the change itself. A greenfield check (an agent that never saw our types) derived the same shape. Rulings:

- Gates take a subset of draw's props: no `pass`, `renderers` or sampled colours.
- `drawPick` gets neither `sampled` nor `sampledDepth`: a pick runs on another encoder and samples no row.
- `sampledDepth` is its own prop, `SampledDepth | null`. The frame order's step picks it, not the row, so it is not keyed per row.
- `drawRenderers` / `pickRenderers` take `(state)` only; no row read their `view`.

Relation to open talks, which this does not settle:

- **Narrow Layer pass contract:** B (Layer-only narrower state) or C (core passes as closures) becomes the type of one prop, `state`. `callKey` is untouched.
- **Declarative frame program:** runtime injection becomes one more prop. Placement, `ContentPass.name` and the three strained cases are untouched.

**#1210:** its five extinction readers convert in whichever PR lands second: `samples: [EXTINCTION_TARGET_ID]` stays, `extinctionBindGroup` takes `sampled[EXTINCTION_TARGET_ID]` in place of the `SlabView`, and the star pick binds its placeholder. Its v1 glow row must stop going through `createUpsamplePass` typing or have that factory forward `samples`.

## Task 1: Props object for draws and gates

- [x] No behaviour change; `SlabView` keeps its fields in this task.

**Files:** types already on the branch: `src/@types/animation/FadeProp.d.ts`, `src/@types/engine/frame/{PassGateProps,PassPickProps,PassDrawProps,ContentPass,ContentPassDefinition,UpsamplePassRow}.d.ts`. Modify every file `tsc` lists: the pass rows, `passDef` users and factories under `src/layers/**` and `src/services/engine/frame/**`, `executeFrame.ts`, `pickProgram.ts`, `gatePassByFade.ts`, `holdUntilEarthMesh.ts`, `maxProgram.ts`; every test that calls a pass or asserts its call arguments.

**Shape of a row:**

```ts
// before
enabled(_state, ctx, _view, fade) { … }
draw(pass, view, _ctx, state, { flow }, fade) { … }
// after
enabled({ ctx, fade }) { … }
draw({ pass, view, state, renderers: { flow }, fade }) { … }
```

- Destructure in the parameter list and name only what the body reads; no `_unused`.
- `gatePassByFade` and `holdUntilEarthMesh` forward the whole object (`{ ...props, fade }`), so a new input never touches them.
- `createUpsamplePass` forwards `erased.enabled` as it is.
- Leave alone: `render/draw/*` functions, `ContentCompute.encode`, `ScalarVolumePassRow.liveness`, planners and label producers.
- Tests: no new ones. Convert calls and call-argument assertions; no assertion gets weaker.

## Task 2: Typed `sampled` prop

- [x] **Files:** `PassDrawProps.d.ts`, `ContentPassDefinition.d.ts`, `ContentPass.d.ts`, `SlabView.d.ts`, `passDef.ts`, `executeFrame.ts`, `slabs.ts`, `sampledColourFor.ts`, `overlaySceneOcclusion.ts`, `labelsPass.ts`, `createExtinctionPlaceholder.ts` (comment), the tests that stub `sampledColour`, new `tests/services/engine/frame/passDef.test.ts`.

```ts
export type PassDrawProps<K, R, S extends string = string> = PassPickProps<K, R> & {
  /** Each row this pass declares in `samples`: its colour view, or `null` unless an earlier step of THIS view wrote it this frame. */
  readonly sampled: { readonly [Row in S]: GPUTextureView | null };
};
// passDef's last type parameter keeps the literals, so rows need no `as const`:
const S extends readonly string[] = readonly []
```

- `ContentPassDefinition` takes `S`: `samples?: S`, `draw(props: PassDrawProps<K, D, S[number]>)`.
- `sampledColourFor` becomes `sampledColoursOf(samples, writtenInView, renderTargets)` returning the record (rename with `npm run refactor -- rename`). It has no throw. `executeFrame` resolves it per pass, from that pass's own `samples`, before the step's target counts as written. The per-step union goes.
- `SlabView.sampledColour` and `slabViewOf`'s stub go.
- `overlaySceneOcclusion` takes the mask view, not a lookup.
- Tests: in `executeFrame.test.ts` keep the null and written cases, reading `sampled`; delete the throw test; add `hands each pass only the rows it declares itself` (two passes in one step, one declaring, the other's `sampled` equal to `{}`). `passDef.test.ts` holds one type test: a declared row is `GPUTextureView | null`, and an undeclared row, a row in a pass with no `samples`, and `sampled` in `drawPick` each sit under `@ts-expect-error`.

## Task 3: `sampledDepth` leaves `SlabView`

- [ ] **Files:** `PassGateProps.d.ts`, `PassDrawProps.d.ts`, `SlabView.d.ts`, `executeFrame.ts`, `pickProgram.ts`, `sampledDepthBinding.ts`, `sampledDepthOcclusion.ts`, `overlaySceneOcclusion.ts`, `orbitTrailView.ts`, the rows reading it (`asteroidsPass`, `satellitesPass`, `aerialPerspectivePass`, `atmosphereShellPass`, `contactShadowsPass`, `occlusionMaskPass`, `sampledTrailsPass`, both selection rings, `labelsPass`, three orbit-trail rows), comments naming `view.sampledDepth` or `SlabView.sampledDepth`, their tests.

```ts
/** The depth this step's frame-order line samples, `null` on a step that samples none. */
readonly sampledDepth: SampledDepth | null;   // PassGateProps and PassDrawProps
```

- `pickProgram` hands gates `sampledDepth: null`: a pick step samples no depth.
- `contactShadowsPass.enabled` still means "my own row wrote this depth": `sampledDepth?.row === view.slab`. Its pick gate does not exist.
- Tests: convert only.

## Task 4: Docs

- [ ] **Files:** `docs/RENDERER.md` (the extinction, dome-mask and aerial lines naming `sampledColour` / `view.sampledDepth`), `.claude/rules/renderers.md` (Rows bullet: methods take one props object; `samples` types `sampled`), `.claude/skills/renderer/SKILL.md` where it shows positional arguments. Rides the commit of the task it documents.

## Definition of Done

- `grep -rn "sampledColour\b\|view\.sampledDepth" src` is empty.
- No pass row method takes more than one parameter, `drawRenderers` / `pickRenderers` included.
- Reading an undeclared colour row fails `tsc`, shown by `passDef.test.ts`.
- Same picture before and after at one Earth pose (trails, shell, captions), one dome view (caption occlusion) and one Milky Way pose; picking a planet and a caption still selects.
- Out of scope: `ContentCompute.encode` (backlogged), `callKey`, narrowing `PassState`, runtime injection.
