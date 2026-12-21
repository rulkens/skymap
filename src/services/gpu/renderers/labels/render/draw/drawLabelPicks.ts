import type { PickWindow } from '../../../../../../@types/engine/frame/PickWindow';
import type { LabelPickQuad } from '../../../../../../@types/rendering/LabelPickQuad';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { LabelPickDef } from '../../@types/LabelPickDef';
import PICK from '../../../../shaders/labels/pick.wesl?static';
import { LABEL_RECORD_CAPACITY } from '../../../../../../data/labels/labelRecordCapacity';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { uniformBindGroup } from '../../../../resources/uniformBindGroup';
import { LABEL_PICK_INSTANCE_STRIDE } from '../../data/labelPickInstanceStride';
import { LABEL_PICK_LAYOUT } from '../layouts/labelPickLayout';

const INSTANCE_WORDS = LABEL_PICK_INSTANCE_STRIDE / 4;
const SCRATCH_BYTES = new ArrayBuffer(LABEL_RECORD_CAPACITY * LABEL_PICK_INSTANCE_STRIDE);
const SCRATCH_F32 = new Float32Array(SCRATCH_BYTES);
const SCRATCH_U32 = new Uint32Array(SCRATCH_BYTES);
const UNIFORM_SCRATCH = new Float32Array(PICK.structs.LabelPickUniforms.uniform.size / 4);

/**
 * Stamp `quads` (canvas px) into an already-begun r32uint pick pass, shifted into `window`'s
 * frame. They draw in array order sharing one depth band, so the first of two overlapping quads
 * wins the pixel: pass the nearest subject first. Binds its own group 0; a COSMO caller restores
 * the shared point-pick camera prefix afterwards.
 */
export function drawLabelPicks(
  pass: GPURenderPassEncoder,
  picks: Ready<LabelPickDef>,
  quads: readonly LabelPickQuad[],
  window: PickWindow,
): void {
  const n = Math.min(quads.length, LABEL_RECORD_CAPACITY);
  if (n === 0) return;
  const { device, pipelines, resources } = picks;

  const [ox, oy] = window.originPx;
  writeUniforms(PICK.structs.LabelPickUniforms.uniform, UNIFORM_SCRATCH, {
    viewportPx: window.sizePx,
  });
  device.queue.writeBuffer(resources.uniforms, 0, UNIFORM_SCRATCH);

  for (let i = 0; i < n; i++) {
    const q = quads[i]!;
    const base = i * INSTANCE_WORDS;
    SCRATCH_F32[base + 0] = q.rect.x0 - ox;
    SCRATCH_F32[base + 1] = q.rect.y0 - oy;
    SCRATCH_F32[base + 2] = q.rect.x1 - ox;
    SCRATCH_F32[base + 3] = q.rect.y1 - oy;
    SCRATCH_U32[base + 4] = q.packedId >>> 0;
  }
  device.queue.writeBuffer(resources.instances, 0, SCRATCH_F32, 0, n * INSTANCE_WORDS);

  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, uniformBindGroup(device, LABEL_PICK_LAYOUT, resources.uniforms));
  pass.setVertexBuffer(0, resources.instances);
  // Six vertices per quad (lib/billboard's quadCorner triangle list).
  pass.draw(6, n);
}
