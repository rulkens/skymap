/**
 * orbitTrailRenderer — Keplerian orbit trails as screen-space conics in the
 * depthless HDR accumulation (spec 2026-07-11 §6; ribbon impostor spec
 * 2026-07-31 §2.2/§2.4/§Task 12). ONE production pipeline (`vsRibbon` + `fs`)
 * over one fragment module and one instance VBO — the CPU clips every orbit
 * to its in-front-of-camera arc, so the vertex stage never needs a second
 * fallback pipeline for the behind-camera case. Same profile as
 * `planetRenderer` otherwise — additive, depthless, cull-none. Every per-orbit
 * quantity rides the instance record; the one bind group is the frame's
 * occluder spheres plus the sampled scene depth (lib/trailOcclusion.wesl),
 * written once per draw.
 * @module
 */

import type { OrbitTrailDrawArgs } from '../../../../@types/rendering/orbitTrailRenderer/OrbitTrailDrawArgs';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { OrbitTrailRenderer } from '../../../../@types/rendering/orbitTrailRenderer/OrbitTrailRenderer';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { lazyCompile } from '../../../../../packages/shared/src/services/gpu/pipelines/lazyCompile';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { RIBBON_SEGMENTS } from '../../../../data/bodies/orbitTrailConstants';
import { OCCLUDER_UNIFORM_BYTES, createTrailOcclusionUniforms } from './trailOcclusionUniforms';
import {
  INSTANCE_FLOATS,
  INSTANCE_STRIDE,
  ORBIT_TRAIL_LAYOUT,
  orbitTrailDebugPipeline,
  orbitTrailPipeline,
} from './orbitTrailRendererPipelines';

/** Float slot of `viewportPx.x` in an instance record (location 5's `.zw`).
 *  Taking the viewport from the record the vertex stage divides by is what
 *  keeps the two stages' idea of the viewport from ever diverging. */
const INSTANCE_VIEWPORT_FLOAT = 18;

export async function createOrbitTrailRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  requestRender: () => void,
): Promise<OrbitTrailRenderer> {
  // The frame's occluder spheres: the ONE uniform, per frame not per orbit,
  // read by the fragment stage only. Explicit layout, never 'auto'.
  const occluderBuffer = device.createBuffer({
    label: 'orbit-trail-occluder-uniform',
    size: OCCLUDER_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const occluderUniforms = createTrailOcclusionUniforms();
  const ribbonPipeline = await renderPipeline(device, orbitTrailPipeline(targetFormat));
  const debugRibbonPipeline = lazyCompile(
    'orbit-trail-debug',
    () => renderPipeline(device, orbitTrailDebugPipeline(targetFormat)),
    requestRender,
  );

  // Grown on demand, sized by SLOTS (`instances.length / INSTANCE_FLOATS`),
  // not by `count` — mirrors starPointRenderer's instance buffer. No fixed
  // cap.
  let instanceBuffer: GPUBuffer | null = null;
  let capacitySlots = 0;

  // Keyed on the depth view it was built over: `depthViewOf('foreground:0')`
  // hands back a NEW view once that row reallocates, and a bind group holding
  // the destroyed texture is a validation error — on iOS a silently dropped
  // frame. Identity, not size, is the key: it is the only thing that always
  // changes on a reallocation. Hence built at the first draw, not here.
  let bindGroup: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null = null;

  // ── draw ──────────────────────────────────────────────────────────────────

  function draw(pass: GPURenderPassEncoder, args: OrbitTrailDrawArgs): void {
    const { instances, count, occluders, depth, showImpostor = false } = args;

    // Zero is a whole-call no-op — no upload, no draw.
    if (count === 0) return;

    // A count the caller's own packed array cannot back is a programming
    // error, not a runtime condition to paper over — throw rather than read
    // past the array.
    const slots = instances.length / INSTANCE_FLOATS;
    if (count < 0 || count > slots) {
      throw new Error(
        `orbitTrailRenderer.draw: count (${count}) does not fit the packed instances array (${instances.length} floats, ${slots} slots)`,
      );
    }

    if (instanceBuffer === null || slots > capacitySlots) {
      instanceBuffer?.destroy();
      capacitySlots = slots;
      instanceBuffer = device.createBuffer({
        label: 'orbit-trail-instance-vbo',
        size: capacitySlots * INSTANCE_STRIDE,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }

    device.queue.writeBuffer(instanceBuffer, 0, instances, 0, instances.length);
    pass.setVertexBuffer(0, instanceBuffer);

    occluderUniforms.write(
      occluders,
      depth.frame,
      instances.subarray(INSTANCE_VIEWPORT_FLOAT, INSTANCE_VIEWPORT_FLOAT + 2),
    );
    device.queue.writeBuffer(occluderBuffer, 0, occluderUniforms.scratch);

    if (bindGroup === null || bindGroup.depthView !== depth.view) {
      bindGroup = {
        depthView: depth.view,
        group: device.createBindGroup({
          label: 'orbit-trail-bg',
          layout: bindGroupLayout(device, ORBIT_TRAIL_LAYOUT),
          entries: [
            { binding: 0, resource: { buffer: occluderBuffer } },
            { binding: 1, resource: depth.view },
          ],
        }),
      };
    }
    pass.setBindGroup(0, bindGroup.group);

    pass.setPipeline(ribbonPipeline);
    pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);

    // The debug overlay is a LENS over the real trail, not a replacement —
    // this draw is IN ADDITION to the production one above, reusing the
    // exact same vertex count so the overlay lands on the real geometry
    // rather than some independently-derived footprint.
    const debug = showImpostor ? debugRibbonPipeline.get() : null;
    if (debug) {
      pass.setPipeline(debug);
      pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
    }
  }

  // ── destroy ───────────────────────────────────────────────────────────────

  function destroy(): void {
    occluderBuffer.destroy();
    instanceBuffer?.destroy();
    instanceBuffer = null;
    capacitySlots = 0;
  }

  const renderer: OrbitTrailRenderer = {
    label: 'orbitTrailRenderer',
    draw,
    destroy,
  };
  renderer satisfies Renderer;
  return renderer;
}
