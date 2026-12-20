/**
 * structureMarkerRenderer — instanced halo + ring overlay for the
 * `type:'structure'` categories of one slab; each slab gets its own instance
 * and buffers.
 * The producer (`produceStructureMarkers`) feeds it descriptors; the
 * store it visualises is the Layer runtime's `store`.
 *
 * ### Why one renderer for three pipelines?
 *
 * Halo, ring, and ringPick share the same per-instance data (position,
 * radius, tints, alphas) and the same camera uniform; only the fragment
 * math differs (additive radial gradient vs. screen-AA ring vs. pick
 * encode).  One renderer owning all three pipelines + one shared
 * instance buffer lets `setMarkers` upload once per frame, versus
 * parallel instance buffers per pipeline.
 *
 * ### One draw per category
 *
 * `draw`/`pickRing` partition descriptors by category and issue one
 * instanced draw per non-empty bucket, binding that category's
 * SourceUniforms at `@group(2)`.  The uniform carries the category's
 * 6-bit `sourceCode`, which the ringPick fragment composes into
 * `packPickWord(sourceCode, structureIndex)`'s word — the same
 * per-source pattern `galaxyPointRenderer` uses per galaxy catalog.  Buckets are
 * the categories handed to the factory (one instance per slab), so a new
 * structure source needs no change here.
 *
 * Voids skip the halo draw — a halo implies matter where the structure
 * is defined by absence.  The descriptor's `haloColor` alpha 0 is the
 * gate; the descriptor still flows into the partition for ring + pick.
 *
 * ### CPU-only mode
 *
 * Constructed with a null device for unit tests.  GPU resource
 * allocation is guarded by `if (device)` so `setMarkers` packs the
 * CPU scratch buffer + bumps the counter without touching the GPU.
 * Mirrors `labelRenderer.ts`'s null-device pattern.
 *
 * ### Pipeline layout
 *
 * Each pipeline gets its own GPUShaderModule (never share one across
 * pipelines — WebGPU `layout:'auto'` bites otherwise; see the MEMORY
 * note `feedback_webgpu_auto_layout_trap.md`).  All share an EXPLICIT
 * pipeline layout — CameraUniforms BGL at `@group(0)`, a placeholder
 * FadeUniforms BGL at `@group(1)` (unused by these shaders but it must
 * match whatever a prior HDR pass left bound at slot 1), SourceUniforms
 * BGL at `@group(2)` — so one `device.createBindGroup(...)` is valid
 * against every pipeline (which `layout:'auto'` does NOT guarantee).
 */

import type { GpuContext } from '../../../../../packages/shared/src/@types/rendering/GpuContext';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StructureMarkerRenderer } from '../@types/StructureMarkerRenderer';
import type { StructureMarkerDescriptor } from '../@types/StructureMarkerDescriptor';
import { STRUCTURE_IDS } from '../../../../data/structure/structureIds';
import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  CAMERA_UNIFORM_BYTES,
  writeCameraPrefix,
} from '../../../../services/gpu/lib/cameraUniforms';
import { createDummyFadeBindGroup } from '../../../../services/gpu/lib/dummyFade';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { rebaseViewProj } from '../../../../utils/camera/projection/rebaseViewProj';
import type { COSMO, NEAR0 } from '../../../../services/engine/frame/slabs';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import {
  MARKER_CAMERA_LAYOUT,
  MARKER_INSTANCE_BYTES,
  MARKER_SOURCE_LAYOUT,
  markerHaloPipeline,
  markerRingPickPipeline,
  markerRingPipeline,
} from './structureMarkerPipelines';

/**
 * 13 floats per instance × 4 bytes = 52 bytes/instance.
 *
 * Layout (matches VsIn in structureMarker/io.wesl):
 *   [0..2]   position.xyz       — centre relative to the eye (f64-subtracted)
 *   [3]      radiusMpc          — world-space half-extent (ring + halo)
 *   [4..7]   haloColor.rgba     — additive halo tint + final alpha
 *   [8..11]  ringColor.rgba     — ring tint + final alpha
 *   [12]     pickable           — 1 when the ring takes a click, else 0
 *
 * Halo and ring carry independent RGB tints so voids — which opt out
 * of the additive halo entirely (haloAlpha = 0) — can still display
 * their cyan ring without falling back to halo's (0, 0, 0).  Sharing
 * halo's RGB across both pipelines would save stride but can't
 * express that void colour split.
 */
const MARKER_INSTANCE_FLOATS = 13;
const MARKER_PICKABLE_FLOAT = 12;

/** SourceUniforms = u32 sourceCode + 12 bytes pad = 16 bytes. */
const SOURCE_UNIFORM_BYTES = 16;

/** A per-category bag seeded to `init` — a new structure source can't leave a bucket unset. */
function byCategory<T>(init: T): Record<StructureId, T> {
  return Object.fromEntries(STRUCTURE_IDS.map((c) => [c, init])) as Record<StructureId, T>;
}

export async function createStructureMarkerRenderer(
  ctx: GpuContext,
  /**
   * The colour-attachment format the halo + ring pipelines write into.
   * `structureMarkersPass` draws into the hdr target, so the format is the
   * offscreen HDR target (`rgba16float`) — NOT `ctx.format`, which is the canvas
   * swap-chain (`bgra8unorm`).  Halos accumulate additively into the same
   * float buffer the points / quads / disks / filaments write, then the
   * tone-map pass compresses everything onto the swap chain.  Passing
   * `ctx.format` here would trip a WebGPU validation error at draw time
   * (`attachment state … is not compatible with [RenderPassEncoder]`).
   * Mirrors the `targetFormat` parameter on `createFilamentRenderer`.
   */
  targetFormat: GPUTextureFormat,
  /**
   * The slab this instance draws and picks in. It fixes the ring-pick depth
   * convention and format (a format mismatch invalidates the whole pick encoder),
   * and NEAR0 ranks the pick in a fixed band above the star bands while COSMO keeps
   * true depth so rings compete with galaxies.
   */
  slab: typeof NEAR0 | typeof COSMO,
  /** The categories this instance buckets, in draw order; descriptors of others are ignored. */
  categories: readonly StructureId[],
  /** Each category's pick code, written into its SourceUniforms for `ringPick.wesl`. */
  codeOf: (category: StructureId) => number,
  initialCapacity = 64,
): Promise<StructureMarkerRenderer> {
  const device = ctx.device as GPUDevice | null;
  const format = targetFormat;

  // Per-instance capacity.  This is an INITIAL hint, not a hard cap:
  // `setMarkers` grows both the CPU scratch buffer and the GPU vertex
  // buffer (see growTo) to fit whatever descriptor count it's handed.
  //
  // Why grow rather than cap: produceMarkers emits one descriptor per
  // marker-bearing structure of a visible category EVERY frame — including
  // fully-faded ones (the emit-all-then-discard contract that keeps the
  // ring-pick instance_index aligned with getStructuresForCategory).  So the
  // count is data-driven (~660 with the M500 ≥ 1.0 cluster cut, more if
  // the catalog grows).  A fixed cap would silently truncate the tail in
  // structure order, both dropping whole categories off-screen (clusters
  // saturate the buffer first, so superclusters and voids never get
  // packed — visible only with clusters toggled off) AND desyncing the
  // per-category pick index.  Growing keeps the renderer correct for
  // any catalog size; the buffer is tiny (660 × 52 B ≈ 34 KB).
  let capacity = initialCapacity;
  let instanceBuf = new Float32Array(capacity * MARKER_INSTANCE_FLOATS);
  let currentMarkerCount = 0;
  // The eye the instances are packed against: draw and pick rebase the f64
  // view-projection on it, so no caller can hand a matrix for another eye.
  let packedEye: Vec3 = [0, 0, 0];

  // Per-category bucket bookkeeping: where each category's run begins
  // in the instance buffer + how many descriptors it owns.  Reset at
  // the start of every setMarkers call.
  const bucketOffsets = byCategory(0);
  const bucketCounts = byCategory(0);
  const owned: ReadonlySet<StructureId> = new Set(categories);

  // GPU resources — null when device is null.
  let haloPipeline: GPURenderPipeline | null = null;
  let ringPipeline: GPURenderPipeline | null = null;
  // Ring-pick pipeline — same vertex source as ringPipeline, fragment
  // swapped to ringPick.wesl's fsRingPick + colour target swapped to
  // r32uint + a depth attachment added.  See the pick pipeline build below for
  // the full rationale; in short, this is the structure-marker sibling of the
  // galaxy pick path in galaxyPickRenderer.ts.
  let ringPickPipeline: GPURenderPipeline | null = null;
  let uniformBuffer: GPUBuffer | null = null;
  let instanceBuffer: GPUBuffer | null = null;
  // Inert FadeUniforms bound at @group(1) by the draw and the pick alike: no shader
  // here reads it, but the layout lists the fade layout at that slot so other
  // passes' bound fade groups stay layout-compatible across the encoder boundary.
  let dummyFadeBuffer: GPUBuffer | null = null;
  let dummyFadeBindGroup: GPUBindGroup | null = null;
  // The pick path's OWN @group(0) camera — never the draw-time
  // `uniformBuffer`, which holds the last VISUAL frame's camera and would hand
  // the ring vertex stage a stale snapshot of the pose being picked.
  let pickCameraBuffer: GPUBuffer | null = null;
  let pickCameraBindGroup: GPUBindGroup | null = null;
  const sourceBuffers = byCategory<GPUBuffer | null>(null);
  let cameraBindGroup: GPUBindGroup | null = null;
  const sourceBindGroups = byCategory<GPUBindGroup | null>(null);

  if (device) {
    const cameraBgl = bindGroupLayout(device, MARKER_CAMERA_LAYOUT);
    const markerSourceBgl = bindGroupLayout(device, MARKER_SOURCE_LAYOUT);
    [haloPipeline, ringPipeline, ringPickPipeline] = await Promise.all([
      renderPipeline(device, markerHaloPipeline(format)),
      renderPipeline(device, markerRingPipeline(format)),
      renderPipeline(device, markerRingPickPipeline(slab)),
    ]);

    const dummyFade = createDummyFadeBindGroup(device, 'structure-marker');
    dummyFadeBuffer = dummyFade.buffer;
    dummyFadeBindGroup = dummyFade.bindGroup;

    pickCameraBuffer = device.createBuffer({
      label: 'structure-marker-pick-camera',
      size: CAMERA_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    pickCameraBindGroup = device.createBindGroup({
      label: 'structure-marker-pick-camera-bg',
      layout: cameraBgl,
      entries: [{ binding: 0, resource: { buffer: pickCameraBuffer } }],
    });

    uniformBuffer = device.createBuffer({
      label: 'structure-marker-uniforms',
      size: CAMERA_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    instanceBuffer = device.createBuffer({
      label: 'structure-marker-instances',
      size: capacity * MARKER_INSTANCE_BYTES,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });

    cameraBindGroup = device.createBindGroup({
      label: 'structure-marker-camera-bg',
      layout: cameraBgl,
      entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
    });

    // Per-category SourceUniforms — written once at construction.
    for (const cat of categories) {
      const buf = device.createBuffer({
        label: `structure-marker-source-${cat}`,
        size: SOURCE_UNIFORM_BYTES,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      // Write the 6-bit pick code at offset 0; rest stays zero.
      const u32 = new Uint32Array(SOURCE_UNIFORM_BYTES / 4);
      u32[0] = codeOf(cat);
      device.queue.writeBuffer(buf, 0, u32);
      sourceBuffers[cat] = buf;
      sourceBindGroups[cat] = device.createBindGroup({
        label: `structure-marker-source-bg-${cat}`,
        layout: markerSourceBgl,
        entries: [{ binding: 0, resource: { buffer: buf } }],
      });
    }
  }

  /**
   * Ensure the CPU scratch + GPU vertex buffers can hold at least `n`
   * instances, doubling capacity until they do.  No-op when the current
   * capacity already fits, so the steady state (after the catalog lands)
   * pays nothing.  Reallocating the GPU buffer is safe here: setMarkers
   * runs at frame start before this frame's submit; render reads the
   * `instanceBuffer` closure variable freshly each call, so it always
   * binds the current buffer.  destroy() on the old buffer is safe after
   * the prior frame's submit — WebGPU keeps the backing memory alive
   * until in-flight GPU reads complete.  Growth happens at most a handful
   * of times ever (64 → 128 → … until it fits ~660) then never again.
   */
  function growTo(n: number): void {
    if (n <= capacity) return;
    while (capacity < n) capacity *= 2;
    instanceBuf = new Float32Array(capacity * MARKER_INSTANCE_FLOATS);
    if (device) {
      instanceBuffer?.destroy();
      instanceBuffer = device.createBuffer({
        label: 'structure-marker-instances',
        size: capacity * MARKER_INSTANCE_BYTES,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
  }

  function setMarkers(descriptors: readonly StructureMarkerDescriptor[], camPos: Vec3): void {
    // Partition descriptors by category — preserves order within each
    // category and keeps the instance buffer cache-friendly.  A handful
    // of categories means a few passes over the input is fine.
    currentMarkerCount = 0;
    packedEye = [camPos[0], camPos[1], camPos[2]];
    for (const c of categories) bucketCounts[c] = 0;

    // Grow to fit the full descriptor set — no truncation.  See growTo
    // and the `capacity` docstring for why a cap here would be a
    // correctness bug (dropped categories + desynced pick index), not
    // just a visual budget knob.
    growTo(descriptors.length);

    // First pass: count per category to compute offsets.
    const count = descriptors.length;
    for (let i = 0; i < count; i++) {
      if (owned.has(descriptors[i]!.category)) bucketCounts[descriptors[i]!.category]++;
    }
    // Prefix-sum the counts into per-category run offsets.
    let acc = 0;
    for (const c of categories) {
      bucketOffsets[c] = acc;
      acc += bucketCounts[c];
    }

    // Second pass: pack into the instance buffer in category-ordered runs.
    const writeCursor: Record<StructureId, number> = { ...bucketOffsets };
    for (let i = 0; i < count; i++) {
      const d = descriptors[i]!;
      if (!owned.has(d.category)) continue;
      const slot = writeCursor[d.category];
      writeCursor[d.category]++;
      const base = slot * MARKER_INSTANCE_FLOATS;
      // Subtract in f64 BEFORE the Float32Array write narrows: absolute Mpc
      // positions would quantise a nearby marker onto a coarse f32 grid.
      instanceBuf[base + 0] = d.worldPos[0] - camPos[0];
      instanceBuf[base + 1] = d.worldPos[1] - camPos[1];
      instanceBuf[base + 2] = d.worldPos[2] - camPos[2];
      instanceBuf[base + 3] = d.radiusMpc;
      instanceBuf[base + 4] = d.haloColor[0];
      instanceBuf[base + 5] = d.haloColor[1];
      instanceBuf[base + 6] = d.haloColor[2];
      instanceBuf[base + 7] = d.haloColor[3];
      instanceBuf[base + 8] = d.ringColor[0];
      instanceBuf[base + 9] = d.ringColor[1];
      instanceBuf[base + 10] = d.ringColor[2];
      instanceBuf[base + 11] = d.ringColor[3];
      instanceBuf[base + MARKER_PICKABLE_FLOAT] = d.pickable ? 1 : 0;
      currentMarkerCount++;
    }

    if (!device || !instanceBuffer || currentMarkerCount === 0) return;
    device.queue.writeBuffer(
      instanceBuffer,
      0,
      instanceBuf,
      0,
      currentMarkerCount * MARKER_INSTANCE_FLOATS,
    );
  }

  function draw(
    pass: GPURenderPassEncoder,
    viewProj: Float64Array,
    viewportSize: Vec2,
    pxPerRad: number,
  ): void {
    if (
      !device ||
      !haloPipeline ||
      !ringPipeline ||
      !uniformBuffer ||
      !instanceBuffer ||
      !cameraBindGroup ||
      !dummyFadeBindGroup
    )
      return;
    if (currentMarkerCount === 0) return;

    // The 80-byte CameraUniforms prefix, rebased on the eye the eye-relative
    // instances were packed against.
    const uni = new Float32Array(CAMERA_UNIFORM_BYTES / 4);
    writeCameraPrefix(uni, narrowMat4(rebaseViewProj(viewProj, packedEye)), viewportSize, pxPerRad);
    device.queue.writeBuffer(uniformBuffer, 0, uni);

    pass.setBindGroup(0, cameraBindGroup);
    pass.setBindGroup(1, dummyFadeBindGroup);

    // Halo passes first (additive) — voids skip; see spec §2.1.  We
    // could check bucket-level halo presence by inspecting each
    // descriptor's haloAlpha, but issuing the draw with haloAlpha == 0
    // on every instance is cheap and the per-fragment math is
    // multiplied by 0 → no observable contribution.  For voids the
    // descriptor sets haloAlpha = 0 (set by produceMarkers), so the
    // draw is a no-op visually.  Keep the per-category dispatch
    // explicit anyway — the pick path branches on category.
    //
    // Per-category instance_index: rather than draw with
    // firstInstance=bucketOffset (which would make the GPU's
    // @builtin(instance_index) a GLOBAL slot across all categories),
    // slide setVertexBuffer's byte-offset to the bucket start and
    // draw with firstInstance=0.  That way instance_index runs 0..count-1
    // per category — the index the CPU-side pick resolver expects when
    // it does `categoryStructures[structureIndex]`.  Functionally identical for
    // the visible draws (their shaders don't read instance_index for
    // visual output); load-bearing for the pick path.
    pass.setPipeline(haloPipeline);
    for (const cat of categories) {
      if (cat === 'void') continue; // explicit skip per spec
      if (bucketCounts[cat] === 0) continue;
      const bg = sourceBindGroups[cat];
      if (!bg) continue;
      pass.setBindGroup(2, bg);
      pass.setVertexBuffer(0, instanceBuffer, bucketOffsets[cat] * MARKER_INSTANCE_BYTES);
      pass.draw(6, bucketCounts[cat], 0, 0);
    }

    // Ring passes second (premultiplied OVER — composites over halo).
    pass.setPipeline(ringPipeline);
    for (const cat of categories) {
      if (bucketCounts[cat] === 0) continue;
      const bg = sourceBindGroups[cat];
      if (!bg) continue;
      pass.setBindGroup(2, bg);
      pass.setVertexBuffer(0, instanceBuffer, bucketOffsets[cat] * MARKER_INSTANCE_BYTES);
      pass.draw(6, bucketCounts[cat], 0, 0);
    }
  }

  function markerCount(): number {
    return currentMarkerCount;
  }

  /**
   * Issue per-category structure ring pick draws into the caller-supplied
   * render pass, binding every group the pick pipeline declares: @group(0)
   * (our own pick camera, the 80-byte prefix packed from the pick-time
   * pose), @group(1) (dummy fade) and @group(2) (per-category source),
   * then one `draw(6, count)` per non-empty bucket.
   *
   * We reuse the same per-category bucketing the visible draw path
   * already produced in `setMarkers` (bucketOffsets + bucketCounts +
   * sourceBindGroups + instanceBuffer).  The instanceBuffer's per-
   * instance layout matches what ring.wesl's vertex stage expects —
   * which is the same source the pick pipeline's vertex stage compiles
   * from — so no separate vertex data is needed.
   *
   * Voids ARE included in the pick path (unlike the halo draw, which
   * skips them) — a user should still be able to click a void's ring.
   */
  function pickRing(
    passEncoder: GPURenderPassEncoder,
    viewProj: Float64Array,
    viewportPx: Vec2,
    pxPerRad: number,
  ): void {
    if (!device || !ringPickPipeline || !instanceBuffer || !dummyFadeBindGroup) return;
    if (!pickCameraBuffer || !pickCameraBindGroup) return;
    if (currentMarkerCount === 0) return;
    // Same prefix write as `draw`, into the pick buffer.
    const uni = new Float32Array(CAMERA_UNIFORM_BYTES / 4);
    writeCameraPrefix(uni, narrowMat4(rebaseViewProj(viewProj, packedEye)), viewportPx, pxPerRad);
    device.queue.writeBuffer(pickCameraBuffer, 0, uni);
    passEncoder.setPipeline(ringPickPipeline);
    passEncoder.setBindGroup(0, pickCameraBindGroup);
    passEncoder.setBindGroup(1, dummyFadeBindGroup);
    for (const cat of categories) {
      if (bucketCounts[cat] === 0) continue;
      const bg = sourceBindGroups[cat];
      if (!bg) continue;
      passEncoder.setBindGroup(2, bg);
      // Per-category instance_index via vertex-buffer offset (NOT
      // firstInstance).  See the visible-draw block above for the
      // rationale — keeps structureIndex 0..count-1 per category so the
      // CPU-side resolver can do `categoryStructures[structureIndex]` directly.
      passEncoder.setVertexBuffer(0, instanceBuffer, bucketOffsets[cat] * MARKER_INSTANCE_BYTES);
      passEncoder.draw(6, bucketCounts[cat], 0, 0);
    }
  }

  function destroy(): void {
    uniformBuffer?.destroy();
    instanceBuffer?.destroy();
    dummyFadeBuffer?.destroy();
    pickCameraBuffer?.destroy();
    for (const cat of categories) {
      sourceBuffers[cat]?.destroy();
    }
  }

  const renderer: StructureMarkerRenderer = {
    label: 'structureMarkerRenderer',
    setMarkers,
    draw,
    markerCount,
    pickRing,
    destroy,
  };
  renderer satisfies Renderer;
  return renderer;
}
