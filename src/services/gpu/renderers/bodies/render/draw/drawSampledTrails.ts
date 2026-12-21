import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SampledTrailFrame } from '../../../../../../@types/rendering/sampledTrailRenderer/SampledTrailFrame';
import type { SampledTrailDef } from '../../@types/SampledTrailDef';
import type { SampledTrailDraw } from '../../@types/SampledTrailDraw';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { SAMPLED_TRAIL_WIDTH_PX } from '../../../../../../data/bodies/sampledTrailStyle';
import { SCALE_UNITS } from '../../../../../../data/scaleUnits';
import { writeHiLoVertex } from '../../../../../../utils/math/writeHiLoVertex';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { SAMPLED_TRAIL_MAX_DRAWS } from '../../data/sampledTrailMaxDraws';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../../data/sampledTrailSlotStride';
import { SAMPLED_TRAIL_VERTEX_STRIDE } from '../../data/sampledTrailVertexStride';
import { uploadTrailOcclusion } from '../../uploadTrailOcclusion';
import { trailGeometryUploads } from '../../utils/trailGeometryUploads';
import { SAMPLED_TRAIL_LAYOUT } from '../layouts/sampledTrailLayout';

const KM_TO_MPC = SCALE_UNITS.KM_TO_MPC;
const HEAD_BYTES = 2 * SAMPLED_TRAIL_VERTEX_STRIDE;

/**
 * Draw `draws` in order, draw `i` taking uniform slot `i`; the pieces must be in the last
 * `uploadTrailGeometry`. Draws past the slot count are skipped with one warning per call.
 */
export const drawSampledTrails: DrawFn<
  SampledTrailDef,
  [frame: SampledTrailFrame, draws: readonly SampledTrailDraw[]]
> = (pass, trails, frame, draws) => {
  const upload = trailGeometryUploads.get(trails.resources.geometry);
  if (upload === undefined || draws.length === 0) return;
  const { device, pipelines, resources } = trails;
  const { vp, camPosMpc, viewportPx, pxPerRad, occluders, depth } = frame;

  uploadTrailOcclusion(device, resources.occluders, occluders, depth.frame, viewportPx);
  // A bind group holding a destroyed depth view is a validation error: `cachedBindGroup` keys on the view, so a reallocation makes a new group.
  const group = cachedBindGroup(
    device,
    SAMPLED_TRAIL_LAYOUT,
    resources.occluders,
    depth.view,
    sizedBufferBinding(resources.slots, VERTEX.structs.TrailUniforms.uniform.size),
  );
  pass.setPipeline(pipelines.trails);
  const eyeMpc = new Float64Array(resources.eyeMpc);
  const eyeRel = new Float64Array(resources.eyeRel);
  const { eyeHiLo, fadeRelKm, headScratch } = resources;
  eyeMpc.set(camPosMpc);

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
    for (let k = 0; k < 3; k++) eyeRel[k] = eyeMpc[k]! - d.centreMpc[k]!;
    writeHiLoVertex(eyeRel, 0, eyeHiLo, 0);
    // Eye-relative km in plain f32: a fade tens of millions of km wide needs no hi/lo pair.
    for (let k = 0; k < 3; k++) fadeRelKm[k] = (d.fadeMpc[k]! - eyeMpc[k]!) / KM_TO_MPC;
    const slotOffset = slot * SAMPLED_TRAIL_SLOT_STRIDE;
    writeUniformBuffer(
      device,
      resources.slots,
      VERTEX.structs.TrailUniforms.uniform,
      {
        cam: { viewProj: vp, viewportPx, pxPerRad },
        camHi: eyeHiLo.subarray(0, 3),
        opacity: d.opacity,
        camLo: eyeHiLo.subarray(3, 6),
        widthPx: SAMPLED_TRAIL_WIDTH_PX,
        color: d.color,
        fadeInvKm: d.fadeRadiusMpc > 0 ? KM_TO_MPC / d.fadeRadiusMpc : 0,
        fadeRelKm: fadeRelKm,
      },
      slotOffset,
    );
    pass.setBindGroup(0, group, [slotOffset]);

    if (d.segmentCount > 0) {
      pass.setVertexBuffer(0, resources.geometry.current!, first * SAMPLED_TRAIL_VERTEX_STRIDE);
      pass.setVertexBuffer(
        1,
        resources.geometry.current!,
        (first + 1) * SAMPLED_TRAIL_VERTEX_STRIDE,
      );
      pass.draw(6, d.segmentCount);
    }
    if (d.headMpc !== null) {
      writeHiLoVertex(d.piece.relMpc, 3 * d.segmentCount, headScratch, 0);
      for (let k = 0; k < 3; k++) eyeRel[k] = d.headMpc[k]! - d.centreMpc[k]!;
      writeHiLoVertex(eyeRel, 0, headScratch, 6);
      const headOffset = slot * HEAD_BYTES;
      device.queue.writeBuffer(resources.heads, headOffset, headScratch);
      pass.setVertexBuffer(0, resources.heads, headOffset);
      pass.setVertexBuffer(1, resources.heads, headOffset + SAMPLED_TRAIL_VERTEX_STRIDE);
      pass.draw(6, 1);
    }
  }
};
