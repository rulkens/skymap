import type { PickWindow } from '../../../../../../@types/engine/frame/PickWindow';
import type { LabelPickQuad } from '../../../../../../@types/rendering/LabelPickQuad';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { LabelPickDef } from '../../@types/LabelPickDef';
import PICK from '../../../../shaders/labels/pick.wesl?static';
import { LABEL_RECORD_CAPACITY } from '../../../../../../data/labels/labelRecordCapacity';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { LABEL_PICK_INSTANCE_STRIDE } from '../../data/labelPickInstanceStride.constants';
import { LABEL_PICK_LAYOUT } from '../layouts/labelPickLayout';

const INSTANCE_WORDS = LABEL_PICK_INSTANCE_STRIDE / 4;

/**
 * Stamp `quads` (canvas px) into an already-begun r32uint pick pass, shifted into `window`'s
 * frame. They draw in array order sharing one depth band, so the first of two overlapping quads
 * wins the pixel: pass the nearest subject first. Binds its own group 0; a COSMO caller restores
 * the shared point-pick camera prefix afterwards.
 */
export const drawLabelPicks: DrawFn<
  LabelPickDef,
  [quads: readonly LabelPickQuad[], window: PickWindow]
> = (pass, picks, quads, window) => {
  const n = Math.min(quads.length, LABEL_RECORD_CAPACITY);
  if (n === 0) return;
  const { device, pipelines, resources } = picks;

  const [ox, oy] = window.originPx;
  writeUniformBuffer(device, resources.uniforms, PICK.structs.LabelPickUniforms.uniform, {
    viewportPx: window.sizePx,
  });

  const staged = new ArrayBuffer(n * LABEL_PICK_INSTANCE_STRIDE);
  const f32 = new Float32Array(staged);
  const u32 = new Uint32Array(staged);

  for (let i = 0; i < n; i++) {
    const q = quads[i]!;
    const base = i * INSTANCE_WORDS;
    f32[base + 0] = q.rect.x0 - ox;
    f32[base + 1] = q.rect.y0 - oy;
    f32[base + 2] = q.rect.x1 - ox;
    f32[base + 3] = q.rect.y1 - oy;
    u32[base + 4] = q.packedId >>> 0;
  }
  device.queue.writeBuffer(resources.instances, 0, f32);

  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, bindGroup(device, LABEL_PICK_LAYOUT, { uniforms: resources.uniforms }));
  pass.setVertexBuffer(0, resources.instances);
  // Six vertices per quad (lib/billboard's quadCorner triangle list).
  pass.draw(6, n);
};
