import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { OrbitTrailDef } from '../../@types/OrbitTrailDef';
import type { OrbitTrailDrawArgs } from '../../@types/OrbitTrailDrawArgs';
import { RIBBON_SEGMENTS } from '../../../../../../data/bodies/orbitTrailConstants';
import { ORBIT_TRAIL_INSTANCE_FLOATS } from '../../data/orbitTrailInstanceFloats';
import { ORBIT_TRAIL_VIEWPORT_FLOAT } from '../../data/orbitTrailViewportFloat';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { ORBIT_TRAIL_INSTANCE_STRIDE } from '../../data/orbitTrailInstanceStride';
import { createTrailOcclusionUniforms } from '../../trailOcclusionUniforms';
import { ORBIT_TRAIL_LAYOUT } from '../layouts/orbitTrailLayout';

// Written and uploaded within one call, so one scratch serves every instance.
const OCCLUDER_SCRATCH = createTrailOcclusionUniforms();

// Keyed on the occluder buffer (per renderer), rebuilt when the depth view is reallocated: a bind
// group holding a destroyed texture is a validation error, on iOS a silently dropped frame.
const groups = new WeakMap<
  GPUBuffer,
  { readonly view: GPUTextureView; readonly group: GPUBindGroup }
>();

/**
 * Draw the first `count` packed records of `instances` as ribbons, growing the instance buffer to
 * fit; `impostor` (declared only while the overlay is on) adds the debug overlay over the same geometry. Zero draws nothing; a count the packed array cannot back throws.
 */
export function drawOrbitTrails(
  pass: GPURenderPassEncoder,
  trails: Ready<OrbitTrailDef>,
  args: OrbitTrailDrawArgs,
): void {
  const { instances, count, occluders, depth, impostor } = args;
  if (count === 0) return;
  const slots = instances.length / ORBIT_TRAIL_INSTANCE_FLOATS;
  if (count < 0 || count > slots) {
    throw new Error(
      `drawOrbitTrails: count (${count}) does not fit the packed instances array (${instances.length} floats, ${slots} slots)`,
    );
  }
  const { device, pipelines, resources } = trails;

  const buffer = ensureBufferBytes(
    device,
    resources.instances,
    count * ORBIT_TRAIL_INSTANCE_STRIDE,
  );
  device.queue.writeBuffer(buffer, 0, instances, 0, count * ORBIT_TRAIL_INSTANCE_FLOATS);
  OCCLUDER_SCRATCH.write(
    occluders,
    depth.frame,
    instances.subarray(ORBIT_TRAIL_VIEWPORT_FLOAT, ORBIT_TRAIL_VIEWPORT_FLOAT + 2),
  );
  device.queue.writeBuffer(resources.occluders, 0, OCCLUDER_SCRATCH.scratch);

  let cached = groups.get(resources.occluders);
  if (cached === undefined || cached.view !== depth.view) {
    cached = {
      view: depth.view,
      group: device.createBindGroup({
        label: 'orbit-trail-bg',
        layout: bindGroupLayout(device, ORBIT_TRAIL_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: resources.occluders } },
          { binding: 1, resource: depth.view },
        ],
      }),
    };
    groups.set(resources.occluders, cached);
  }
  pass.setBindGroup(0, cached.group);
  pass.setVertexBuffer(0, buffer);
  pass.setPipeline(pipelines.ribbon);
  pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  // A lens over the real trail, not a replacement: same vertex count so it lands on the geometry.
  if (impostor) {
    pass.setPipeline(impostor.pipelines.impostor);
    pass.draw(RIBBON_SEGMENTS * 6, count, 0, 0);
  }
}
