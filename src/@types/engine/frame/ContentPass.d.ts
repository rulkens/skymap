import type { ReadyRecord } from '../../rendering/ReadyRecord';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { SlabView } from './SlabView';
import type { FrameView } from './FrameView';
import type { PassState } from './PassState';
import type { FadeParam } from '../../animation/FadeParam';
import type { ShowKey } from '../../animation/ShowKey';

// `K` types the handed value: a pass written as `ContentPass<'flow'>` must declare
// `fade: 'flow'`, gets a `number`, and still sits in a plain `readonly ContentPass[]`.
/**
 * one renderer call and its enable gate. WHERE it draws is not
 * here: `FRAME_ORDER` (`frameOrder.ts`) names the pass on the line that states
 * the target, the slab and the draw order, so a row and the order cannot
 * disagree.
 *
 * There is deliberately no `deps` bag argument: a pass reads its renderer
 * straight off `state.gpu.*`, which is the end-state the gpu-handle-nullability
 * backlog item wants.
 *
 * **Invariant:** the blend profile baked into the renderer pipeline a `draw`
 * call uses must suit the format + depth of the target its `FRAME_ORDER` line
 * names. Where they differ the pass needs a renderer variant — `drawPick`
 * delegating to a dedicated pick renderer (rather than reusing the main one)
 * is the canonical example, because `r32uint` + `depth24plus` is a second
 * pipeline over the same geometry.
 */
export type ContentPass<K extends ShowKey = ShowKey> = {
  /** Stable identifier: what `FRAME_ORDER` names, and the timing-slot list derives. */
  readonly name: string;
  /**
   * Whether this pass should record draw commands this frame, given the
   * step's already-resolved `SlabView` — a pass on a body roster reads
   * `view.slab.frame.hostId` to gate its own row. Pure: no side effects.
   */
  enabled(
    state: PassState,
    ctx: FrameView,
    view: SlabView,
    ...fade: FadeParam<K, ShowKey>
  ): boolean;
  /**
   * The renderers `draw` draws through, by the name `draw` reads them under: the executor
   * compiles their specs and hands `draw` the ready record, skipping the row (and voting
   * `pipelinesPending`) while any is compiling. Asked only once `enabled` is true, so a
   * pipeline compiles on the first frame its row would draw. A row with no renderer returns
   * `{}`; a renderer not built yet is `null` and skips the row silently.
   */
  drawRenderers(state: PassState, view: SlabView): RendererRecord;
  /**
   * Colour rows `draw` reads through `view.sampledColour`. Static, so `checkFrameOrder` can
   * require the row's writer line to precede every line that runs this row.
   */
  readonly samples?: readonly string[];
  /**
   * Issue draw calls into the open render pass for this step. Called only when
   * `enabled` returned `true`. Must not call `pass.end()` — the pass lifetime
   * is owned by the executor's render step.
   */
  draw(
    pass: GPURenderPassEncoder,
    view: SlabView,
    ctx: FrameView,
    state: PassState,
    renderers: ReadyRecord<RendererRecord>,
    ...fade: FadeParam<K, ShowKey>
  ): void;
  /**
   * Where this pass's pick stamp composites, when that is NOT the pick
   * target its `FRAME_ORDER` slab derives. `'overlay'` is the pick-side twin
   * of drawing into `'swap'` after the body composite: the stamp lands in a
   * pass the fold reads AHEAD of every scene slab, so a caption drawn on top
   * of a body's disc takes the click there too. Absent on every other row ⇒
   * the slab's own pick target, folded by distance.
   *
   * This is a pick-side property, not a frame-sequencing one — which is why
   * it stays on the pass while `target`/`slab` moved to `FRAME_ORDER`.
   */
  readonly pickTarget?: 'overlay';
  /**
   * Whether this pass should record PICK draw commands this frame — the
   * gate the pick program filters `drawPick` by, in place of `enabled`.
   *
   * Optional because for MOST passes the pick set equals the draw set: what
   * you can click is exactly what you can see, so a single `enabled` gate
   * serves both and the pass omits this. A pass declares `pickEnabled` only
   * where the two genuinely differ — usually because the pick set is WIDER:
   *
   *  - `planetsPass` draws only the partition's `flat` branch but is the
   *    SOLE pick site for `flat ∪ textured` (`texturedBodiesPass` carries no
   *    pick aspect), so a textured-only frame (a lone textured Saturn before
   *    its untextured moons resolve into `flat`) must stay pickable while its
   *    visual row leaves the pass plan;
   *  - `bodyGlintsPass` draws only the `glints` branch but also stamps
   *    Earth's caption-range pick footprint, so it must be admitted even with
   *    an empty `glints` branch when the Earth caption is on;
   *  - `blackHoleMarkerPass` stops drawing inside a hole's lens band, but its
   *    stamp stays while the hole's caption still invites the click.
   *
   * Keeping `enabled` narrow (draw set) preserves the executor's "a row that
   * would draw zero bodies must leave the VISUAL pass plan" invariant; the
   * wider pick gate lives here so picking is not forced to inject a no-op row
   * into the visual program.
   *
   * `milkyWayPass` is the one row where it runs the other way — its
   * impostor keeps drawing while the camera flies through the disc but stops
   * taking clicks, because a screen-filling hit target starves everything
   * behind it. A narrower pick gate is only ever right when the content is
   * still visible but is scenery rather than a target; "invisible ⇒
   * unpickable" stays the rule and needs no gate of its own, since `enabled`
   * already carries it.
   *
   * When absent the pick program falls back to `enabled`. Pure: no side
   * effects.
   */
  pickEnabled?(
    state: PassState,
    ctx: FrameView,
    view: SlabView,
    ...fade: FadeParam<K, ShowKey>
  ): boolean;
} & (
  | { readonly drawPick?: undefined; readonly pickRenderers?: undefined }
  | {
      /**
       * Issue pick-ID draw calls for this pass, into the parallel pick
       * program's render pass. A pass that does not participate in picking
       * omits both this and `pickRenderers`.
       */
      drawPick(
        pass: GPURenderPassEncoder,
        view: SlabView,
        ctx: FrameView,
        state: PassState,
        renderers: ReadyRecord<RendererRecord>,
        ...fade: FadeParam<K, ShowKey>
      ): void;
      /**
       * The renderers `drawPick` draws through. Required beside `drawPick` by the type: a pick
       * whose pipelines are not ready skips the pass and so misses.
       */
      pickRenderers(state: PassState, view: SlabView): RendererRecord;
    }
) &
  ([ShowKey] extends [K]
    ? {
        /**
         * The show entry this pass draws. Core resolves its value (fade × clip),
         * skips the pass while it is 0 (every item 0), and hands the same value to all four
         * methods, so one value gates draw and pick.
         */
        readonly fade?: K;
      }
    : { readonly fade: K });
