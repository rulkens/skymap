/**
 * bodyGlintRenderer — the sub-pixel scene bodies as brightness-scaled additive
 * point sprites in the depthless HDR accumulation.
 *
 * ### Why a thin dedicated pipeline — the close sibling of starPointRenderer
 *
 * This is a near-verbatim twin of `starPointRenderer`: a 28-byte instance
 * layout, one 80-byte camera uniform, and a vertex/fragment pair that shares the
 * actual common substance (`lib/camera` + `lib/billboard`, the Gaussian dot) at
 * the WESL level. The two are STRONG candidates to merge into one "point glint"
 * renderer taking `(position, color, brightness)` instances — that fold is
 * surfaced and deliberately DEFERRED in the spec (§14), to avoid entangling the
 * body glints into `starPointRenderer`'s subtle star-jitter rebase seam
 * mid-feature. The single difference the record carries is `brightness` (folded
 * into the tint in the vertex stage) where the star record carries `absMag`.
 *
 * ### Why draw takes the batch, not a setStars step
 *
 * `starPointRenderer` splits `setStars` (upload) from `draw` because its star
 * set is a membership the layer re-partitions; here the layer recomputes every
 * glint's BRIGHTNESS (phase, fade, apparent size) AND its camera-relative anchor
 * every frame, so there is no upload-on-change to cache — the whole batch is
 * fresh each frame. This renderer therefore follows the `planetRenderer` idiom:
 * `draw(pass, instances, count, viewProj, viewportPx)` uploads exactly the first
 * `count` records with one `writeBuffer` and issues one instanced draw. The
 * instance buffer is a single fixed-capacity allocation (there are at most
 * `MAX_GLINTS` seeded bodies), so no grow logic is needed.
 *
 * ### Pipeline profile — additive, depthless
 *
 * Colour target: the caller's `targetFormat` (the `hdr` row's `rgba16float`)
 * with one/one additive blending. NO `depthStencil` state: the `hdr` render
 * target is depthless (`renderTargets.ts`), and a pipeline that declares a depth
 * format for a pass with no depth attachment is a validation error. This is also
 * why the factory takes no `depthFormat` parameter, unlike the sphere-body
 * factories that draw into the depth-bearing `foreground:0` row.
 *
 * ### Precision — camera-relative inputs, then f32 narrowing
 *
 * Both the instance positions and the view-projection arrive already rebased
 * into the CAMERA-RELATIVE frame — the layer subtracts the eye from each anchor
 * and folds the eye offset into the vp via `rebaseViewProj`, both in f64, before
 * handing them here. Rebasing turns both operands into small, well-conditioned
 * numbers, so the f32 narrowing carries no catastrophic cancellation. This
 * renderer stays a dumb pipeline: it narrows whatever frame it is handed — the
 * seam lives in the layer, exactly as for `starPointRenderer`.
 *
 * @module
 */

import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { BodyGlintRenderer } from '../../../../@types/rendering/BodyGlintRenderer';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { CAMERA_UNIFORM_BYTES, writeCameraPrefix } from '../../lib/cameraUniforms';
import { BODY_GLINT_INSTANCE_FLOATS } from '../../../../data/rendering/bodyGlintInstanceFloats';
import { SCENE_PLANETS } from '../../../../data/bodies/scenePlanets';
import {
  BODY_GLINT_LAYOUT,
  BODY_GLINT_STRIDE,
  bodyGlintPipeline,
} from './bodyGlintRendererPipelines';

// Headroom past today's exact seed count, so a new SCENE_PLANETS entry can
// still land without touching this file.
const GLINT_CAPACITY_MARGIN = 4;

/**
 * Upper bound on body glints drawn per frame: worst case every `SCENE_PLANETS`
 * entry packs as a glint the same frame (the glints branch is a SUBSET of
 * `SCENE_PLANETS` in practice — the flat/textured branches take the rest — so
 * this is a safe over-count, not a tight one), plus `GLINT_CAPACITY_MARGIN`
 * headroom. The black-hole marker's own instance packs one glint per hole, far
 * inside this cap. Mirrors `SLAB_ROW_CEILING`'s derivation in
 * `timing/slabRowCeiling.ts` — sized off the registries, not a hand-picked
 * number that silently goes stale as the seed tables grow. The pack loop in
 * `packBodyGlints` stops at the staging buffer's capacity with no error, so zero
 * margin would let the next seeded body silently starve a glint — see "Why
 * draw takes the batch" above, its instance buffer is a single
 * fixed-capacity allocation.
 */
export const MAX_GLINTS = SCENE_PLANETS.length + GLINT_CAPACITY_MARGIN;

export async function createBodyGlintRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): Promise<BodyGlintRenderer> {
  // ── Uniform buffer + CPU scratch ──────────────────────────────────────────
  //
  // The bare 80-byte CameraUniforms prefix: floats 0..15 = viewProj,
  // 16..17 = viewportPx, 18..19 = named pads (stay 0).
  const uniformBuffer = device.createBuffer({
    label: 'body-glints-uniform-buffer',
    size: CAMERA_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const uniformScratch = new Float32Array(CAMERA_UNIFORM_BYTES / 4);

  // ── Bind group (explicit layout, not 'auto') ──────────────────────────────
  const bindGroup = device.createBindGroup({
    label: 'body-glints-bg',
    layout: bindGroupLayout(device, BODY_GLINT_LAYOUT),
    entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });

  // ── Render pipeline (additive, depthless — see module header) ─────────────
  const pipeline = await renderPipeline(device, bodyGlintPipeline(targetFormat));

  // ── Glint instance buffer (fixed capacity) ────────────────────────────────
  //
  // Sized once to MAX_GLINTS records. `draw` overwrites the first `count`
  // records each frame with one `writeBuffer`; the instance step means
  // `@builtin(instance_index)` selects a glint's record. There are at most
  // MAX_GLINTS seeded bodies, so no grow logic is needed.
  const instanceBuffer = device.createBuffer({
    label: 'body-glints-instance-buffer',
    size: MAX_GLINTS * BODY_GLINT_STRIDE,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });

  // ── draw ──────────────────────────────────────────────────────────────────

  function draw(
    pass: GPURenderPassEncoder,
    instances: Float32Array,
    count: number,
    viewProj: Float32Array,
    viewportPx: Vec2,
    pxPerRad: number,
  ): void {
    // Clamp to the cap so an over-count caller draws MAX_GLINTS rather than off
    // the end of the buffer. Nothing to do for a zero-length batch.
    const n = Math.min(Math.max(count, 0), MAX_GLINTS);
    if (n === 0) return;

    // uniformScratch[19] is CameraUniforms' named pad — never written, so it
    // holds its construction-time zero across frames.
    writeCameraPrefix(uniformScratch, viewProj, viewportPx, pxPerRad);
    device.queue.writeBuffer(uniformBuffer, 0, uniformScratch);

    // One upload of exactly the first `n` records (typed-array overload takes
    // the data offset + size in ELEMENTS, not bytes).
    device.queue.writeBuffer(instanceBuffer, 0, instances, 0, n * BODY_GLINT_INSTANCE_FLOATS);

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, instanceBuffer);
    // Six vertices per instanced billboard quad — the vertex stage maps
    // vertex_index 0..5 through lib/billboard's quadCorner.
    pass.draw(6, n);
  }

  // ── destroy ───────────────────────────────────────────────────────────────

  function destroy(): void {
    instanceBuffer.destroy();
    uniformBuffer.destroy();
  }

  const renderer: BodyGlintRenderer = {
    label: 'bodyGlintRenderer',
    draw,
    destroy,
  };
  renderer satisfies Renderer;
  return renderer;
}
