import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { SampledTrailFrame } from '../../../../../../@types/rendering/sampledTrailRenderer/SampledTrailFrame';
import type { SampledTrailDef } from '../../@types/SampledTrailDef';
import type { SampledTrailDraw } from '../../@types/SampledTrailDraw';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { SAMPLED_TRAIL_WIDTH_PX } from '../../../../../../data/bodies/sampledTrailStyle';
import { SCALE_UNITS } from '../../../../../../data/scaleUnits';
import { writeHiLoVertex } from '../../../../../../utils/math/writeHiLoVertex';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SAMPLED_TRAIL_MAX_DRAWS } from '../../data/sampledTrailMaxDraws';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../../data/sampledTrailSlotStride';
import { SAMPLED_TRAIL_VERTEX_STRIDE } from '../../data/sampledTrailVertexStride';
import { createTrailOcclusionUniforms } from '../../trailOcclusionUniforms';
import { trailGeometryUploads } from '../../utils/trailGeometryUploads';
import { SAMPLED_TRAIL_LAYOUT } from '../layouts/sampledTrailLayout';

const KM_TO_MPC = SCALE_UNITS.KM_TO_MPC;
const HEAD_BYTES = 2 * SAMPLED_TRAIL_VERTEX_STRIDE;

// Each is written and uploaded within one call, so one scratch serves every instance.
const OCCLUDER_SCRATCH = createTrailOcclusionUniforms();
const UNIFORM_SCRATCH = new Float32Array(VERTEX.structs.TrailUniforms.uniform.size / 4);
const HEAD_SCRATCH = new Float32Array(HEAD_BYTES / 4);
const EYE_HI_LO = new Float32Array(6);
const EYE_REL = new Float64Array(3);
const EYE_MPC = new Float64Array(3);
const FADE_REL_KM = new Float32Array(3);

// Keyed on the occluder buffer (per renderer), rebuilt when the depth view is reallocated.
const groups = new WeakMap<
  GPUBuffer,
  { readonly view: GPUTextureView; readonly group: GPUBindGroup }
>();

/**
 * Draw `draws` in order, draw `i` taking uniform slot `i`; the pieces must be in the last
 * `uploadTrailGeometry`. Draws past the slot count are skipped with one warning per call.
 */
export function drawSampledTrails(
  pass: GPURenderPassEncoder,
  trails: Ready<SampledTrailDef>,
  frame: SampledTrailFrame,
  draws: readonly SampledTrailDraw[],
): void {
  const upload = trailGeometryUploads.get(trails.resources.geometry);
  if (upload === undefined || draws.length === 0) return;
  const { device, pipelines, resources } = trails;
  const { vp, camPosMpc, viewportPx, pxPerRad, occluders, depth } = frame;

  OCCLUDER_SCRATCH.write(occluders, depth.frame, viewportPx);
  device.queue.writeBuffer(resources.occluders, 0, OCCLUDER_SCRATCH.scratch);
  let cached = groups.get(resources.occluders);
  if (cached === undefined || cached.view !== depth.view) {
    cached = {
      view: depth.view,
      group: device.createBindGroup({
        label: 'sampled-trail-bg',
        layout: bindGroupLayout(device, SAMPLED_TRAIL_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: resources.occluders } },
          { binding: 1, resource: depth.view },
          {
            binding: 2,
            resource: { buffer: resources.slots, size: VERTEX.structs.TrailUniforms.uniform.size },
          },
        ],
      }),
    };
    groups.set(resources.occluders, cached);
  }
  pass.setPipeline(pipelines.trails);
  EYE_MPC.set(camPosMpc);

  if (draws.length > SAMPLED_TRAIL_MAX_DRAWS) {
    console.warn(
      `drawSampledTrails: more than ${SAMPLED_TRAIL_MAX_DRAWS} trail draws in one view; the rest are skipped`,
    );
  }
  const n = Math.min(draws.length, SAMPLED_TRAIL_MAX_DRAWS);
  for (let slot = 0; slot < n; slot++) {
    const d = draws[slot]!;
    const first = upload.firstVertex.get(d.piece);
    if (first === undefined) continue;

    // Vertices are centre-relative, so the shader's eye is too: subtracted in f64, then split.
    for (let k = 0; k < 3; k++) EYE_REL[k] = EYE_MPC[k]! - d.centreMpc[k]!;
    writeHiLoVertex(EYE_REL, 0, EYE_HI_LO, 0);
    // Eye-relative km in plain f32: a fade tens of millions of km wide needs no hi/lo pair.
    for (let k = 0; k < 3; k++) FADE_REL_KM[k] = (d.fadeMpc[k]! - EYE_MPC[k]!) / KM_TO_MPC;
    writeUniforms(VERTEX.structs.TrailUniforms.uniform, UNIFORM_SCRATCH, {
      cam: { viewProj: vp, viewportPx, pxPerRad },
      camHi: EYE_HI_LO.subarray(0, 3),
      opacity: d.opacity,
      camLo: EYE_HI_LO.subarray(3, 6),
      widthPx: SAMPLED_TRAIL_WIDTH_PX,
      color: d.color,
      fadeInvKm: d.fadeRadiusMpc > 0 ? KM_TO_MPC / d.fadeRadiusMpc : 0,
      fadeRelKm: FADE_REL_KM,
    });
    const slotOffset = slot * SAMPLED_TRAIL_SLOT_STRIDE;
    device.queue.writeBuffer(resources.slots, slotOffset, UNIFORM_SCRATCH);
    pass.setBindGroup(0, cached.group, [slotOffset]);

    if (d.segmentCount > 0) {
      pass.setVertexBuffer(0, resources.geometry.buffer, first * SAMPLED_TRAIL_VERTEX_STRIDE);
      pass.setVertexBuffer(1, resources.geometry.buffer, (first + 1) * SAMPLED_TRAIL_VERTEX_STRIDE);
      pass.draw(6, d.segmentCount);
    }
    if (d.headMpc !== null) {
      writeHiLoVertex(d.piece.relMpc, 3 * d.segmentCount, HEAD_SCRATCH, 0);
      for (let k = 0; k < 3; k++) EYE_REL[k] = d.headMpc[k]! - d.centreMpc[k]!;
      writeHiLoVertex(EYE_REL, 0, HEAD_SCRATCH, 6);
      const headOffset = slot * HEAD_BYTES;
      device.queue.writeBuffer(resources.heads, headOffset, HEAD_SCRATCH);
      pass.setVertexBuffer(0, resources.heads, headOffset);
      pass.setVertexBuffer(1, resources.heads, headOffset + SAMPLED_TRAIL_VERTEX_STRIDE);
      pass.draw(6, 1);
    }
  }
}
