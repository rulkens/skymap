import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SampledTrailFrame } from '../../../../../../@types/rendering/sampledTrailRenderer/SampledTrailFrame';
import type { SampledTrailDef } from '../../@types/SampledTrailDef';
import type { SampledTrailDraw } from '../../@types/SampledTrailDraw';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { SAMPLED_TRAIL_WIDTH_PX } from '../../../../../../data/bodies/sampledTrailStyle';
import { SCALE_UNITS } from '../../../../../../data/scaleUnits';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { writeHiLoColumns } from '../../../../../../utils/math/writeHiLoColumns';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { SAMPLED_TRAIL_MAX_DRAWS } from '../../data/sampledTrailMaxDraws.constants';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../../data/sampledTrailSlotStride.constants';
import { uploadTrailOcclusion } from '../../uploadTrailOcclusion';
import type { TrailGeometryUpload } from '../../@types/TrailGeometryUpload';
import { SAMPLED_TRAIL_LAYOUT } from '../layouts/sampledTrailLayout';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from '../layouts/sampledTrailVertexLayout';

const KM_TO_MPC = SCALE_UNITS.KM_TO_MPC;
const VERTEX_STRIDE = SAMPLED_TRAIL_VERTEX_LAYOUT[0].arrayStride;
const HEAD_BYTES = 2 * VERTEX_STRIDE;

/**
 * Draw `draws` in order, draw `i` taking uniform slot `i`; the pieces must be in `upload`, the
 * result of `uploadTrailGeometry`. Draws past the slot count are skipped with one warning per call.
 */
export const drawSampledTrails: DrawFn<
  SampledTrailDef,
  [upload: TrailGeometryUpload, frame: SampledTrailFrame, draws: readonly SampledTrailDraw[]]
> = (pass, trails, upload, frame, draws) => {
  if (draws.length === 0) return;
  const { device, pipelines, resources } = trails;
  const { vp, camPosMpc, viewportPx, pxPerRad, occluders, depth } = frame;

  uploadTrailOcclusion(device, resources.occluders, occluders, depth.frame, viewportPx);
  // A bind group holding a destroyed depth view is a validation error: `bindGroup` keys on the view, so a reallocation makes a new group.
  const group = bindGroup(device, SAMPLED_TRAIL_LAYOUT, {
    occ: resources.occluders,
    sceneDepth: depth.view,
    uniforms: sizedBufferBinding(resources.slots, VERTEX.structs.TrailUniforms.uniform.size),
  });
  pass.setPipeline(pipelines.trails);
  const eyeMpc = new Float64Array(resources.eyeMpc);
  const eyeRel = new Float64Array(resources.eyeRel);
  const { eyeHi, eyeLo, fadeRelKm, headHi, headLo } = resources;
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
    writeHiLoColumns(eyeRel, 0, eyeHi, eyeLo, 0);
    // Eye-relative km in plain f32: a fade tens of millions of km wide needs no hi/lo pair.
    for (let k = 0; k < 3; k++) fadeRelKm[k] = (d.fadeMpc[k]! - eyeMpc[k]!) / KM_TO_MPC;
    const slotOffset = slot * SAMPLED_TRAIL_SLOT_STRIDE;
    writeUniformBuffer(
      device,
      resources.slots,
      VERTEX.structs.TrailUniforms.uniform,
      {
        cam: { viewProj: vp, viewportPx, pxPerRad },
        camHi: eyeHi,
        opacity: d.opacity,
        camLo: eyeLo,
        widthPx: SAMPLED_TRAIL_WIDTH_PX,
        color: d.color,
        fadeInvKm: d.fadeRadiusMpc > 0 ? KM_TO_MPC / d.fadeRadiusMpc : 0,
        fadeRelKm: fadeRelKm,
      },
      slotOffset,
    );
    pass.setBindGroup(0, group, [slotOffset]);

    if (d.segmentCount > 0) {
      pass.setVertexBuffer(0, resources.geometry.current!, first * VERTEX_STRIDE);
      pass.setVertexBuffer(1, resources.geometry.current!, (first + 1) * VERTEX_STRIDE);
      pass.draw(6, d.segmentCount);
    }
    if (d.headMpc !== null) {
      writeHiLoColumns(d.piece.relMpc, 3 * d.segmentCount, headHi, headLo, 0);
      for (let k = 0; k < 3; k++) eyeRel[k] = d.headMpc[k]! - d.centreMpc[k]!;
      writeHiLoColumns(eyeRel, 0, headHi, headLo, 1);
      const headOffset = slot * HEAD_BYTES;
      writeVertices(
        device,
        resources.heads,
        SAMPLED_TRAIL_VERTEX_LAYOUT[0],
        { aHi: headHi, aLo: headLo },
        2,
        2 * slot,
      );
      pass.setVertexBuffer(0, resources.heads, headOffset);
      pass.setVertexBuffer(1, resources.heads, headOffset + VERTEX_STRIDE);
      pass.draw(6, 1);
    }
  }
};
