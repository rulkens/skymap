import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { PositionedStar } from '../../@types/PositionedStar';
import type { StarPointDef } from '../../@types/StarPointDef';
import type { StarPointFrame } from '../../@types/StarPointFrame';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';
import { VIEW_SLOT_COUNT } from '../../../../../data/rendering/viewSlotCount.constants';
import { writeExtinctionKRgb } from '../../../../../utils/gpu/writeExtinctionKRgb';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { STAR_POINT_CAPACITY } from '../../data/starPointCapacity.constants';
import { STAR_POINT_UNIFORM_STRIDE_BYTES } from '../../data/starPointUniformStrideBytes.constants';
import { uploadVertices } from '../../../../../utils/gpu/uploadVertices';
import { STAR_POINTS_INSTANCE_LAYOUT } from '../layouts/starPointsInstanceLayout';
import { STAR_EXTINCTION_POINTS_LAYOUT } from '../layouts/starExtinctionPointsLayout';
import { STAR_POINTS_LAYOUT } from '../layouts/starPointsLayout';

/**
 * Upload `stars` into `frame.viewSlot`'s block and draw them as instanced billboards (six vertices
 * each, mapped through lib/billboard's `quadCorner`). Re-uploaded every frame because the
 * camera-relative positions move with the camera. `frame.extinction` null draws the plain
 * pipeline, which has no extinction group. Nothing is drawn for an empty set.
 */
export const drawStarPoints: DrawFn<
  StarPointDef,
  [stars: readonly PositionedStar[], frame: StarPointFrame]
> = (pass, points, stars, frame) => {
  const { viewSlot } = frame;
  if (viewSlot < 0 || viewSlot >= VIEW_SLOT_COUNT) {
    throw new Error(`starPoints: view slot ${viewSlot} out of range (${VIEW_SLOT_COUNT} slots)`);
  }
  if (stars.length === 0) return;
  if (stars.length > STAR_POINT_CAPACITY) {
    throw new Error(
      `starPoints: ${stars.length} stars exceed the seeded roster ${STAR_POINT_CAPACITY}`,
    );
  }
  const { device, pipelines, resources } = points;
  const uniformOffset = viewSlot * STAR_POINT_UNIFORM_STRIDE_BYTES;
  const instance = STAR_POINTS_INSTANCE_LAYOUT[0];
  const instanceOffset = viewSlot * STAR_POINT_CAPACITY * instance.arrayStride;

  // f64 to f32 narrowing is deliberate: the caller hands positions in already camera-relative.
  const staging = resources.records;
  const stride = instance.arrayStride >> 2;
  const { fields } = instance.record;
  const positionAt = fields.position!.offset >> 2;
  const colorAt = fields.color!.offset >> 2;
  const absMagAt = fields.absMag!.offset >> 2;
  for (let i = 0, w = 0; i < stars.length; i++, w += stride) {
    const star = stars[i]!;
    const { positionMpc: p, color: c } = star;
    staging[w + positionAt] = p[0];
    staging[w + positionAt + 1] = p[1];
    staging[w + positionAt + 2] = p[2];
    staging[w + colorAt] = c[0];
    staging[w + colorAt + 1] = c[1];
    staging[w + colorAt + 2] = c[2];
    staging[w + absMagAt] = star.absMag;
  }
  uploadVertices(
    device,
    resources.instances,
    instance,
    staging,
    stars.length,
    viewSlot * STAR_POINT_CAPACITY,
  );
  writeUniformBuffer(
    device,
    resources.uniforms,
    VERTEX.structs.StarPointUniforms.uniform,
    {
      cam: { viewProj: frame.viewProj, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
      sizePx: frame.sizePx,
      brightness: frame.brightness,
      pxPerRad: frame.pxPerRad,
    },
    uniformOffset,
  );
  const { extinction } = frame;
  pass.setPipeline(extinction === null ? pipelines.plain : pipelines.extincted);
  pass.setBindGroup(
    0,
    bindGroup(device, STAR_POINTS_LAYOUT, {
      uniforms: sizedBufferBinding(
        resources.uniforms,
        VERTEX.structs.StarPointUniforms.uniform.size,
        uniformOffset,
      ),
    }),
  );
  if (extinction !== null) {
    writeExtinctionKRgb(device, resources.extinctionKRgb, extinction.kRgb);
    pass.setBindGroup(
      1,
      bindGroup(device, STAR_EXTINCTION_POINTS_LAYOUT, {
        extinctionRow: extinction.row,
        extinctionKRgb: resources.extinctionKRgb,
      }),
    );
  }
  pass.setVertexBuffer(0, resources.instances, instanceOffset);
  pass.draw(6, stars.length);
};
