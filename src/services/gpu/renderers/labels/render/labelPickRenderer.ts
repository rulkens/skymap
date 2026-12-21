/**
 * labelPickRenderer: one instanced screen-space rectangle per legible label, stamping the label
 * subject's packed identity so clicking a name selects the thing it names. It records into an
 * already-begun pick pass and owns no pass, texture or readback; one draw per slab per frame.
 */

import type { LabelPickRenderer } from '../@types/LabelPickRenderer';
import type { LabelPickPipelineOptions } from '../@types/LabelPickPipelineOptions';
import { LABEL_RECORD_CAPACITY } from '../../../../../data/labels/labelRecordCapacity';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { LABEL_PICK_INSTANCE_STRIDE } from '../data/labelPickInstanceStride';
import { labelPickPipeline } from './pipelines/labelPickPipeline';

/** `LabelPickUniforms` (pick.wesl): vec2<f32> viewportPx, padded to 16 bytes. */
const UNIFORM_BYTES = 16;

export function createLabelPickRenderer(
  device: GPUDevice,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): LabelPickRenderer {
  const opts: LabelPickPipelineOptions = { depthFormat, reversedZ };
  return createRenderer(
    device,
    rendererDef({
      label: 'labelPick',
      specs: { pick: labelPickPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('label-pick-uniform', UNIFORM_BYTES),
        // One quad per label record at most, so the buffer never grows.
        instances: vertexBuffer(
          'label-pick-instance-vbo',
          LABEL_RECORD_CAPACITY * LABEL_PICK_INSTANCE_STRIDE,
        ),
      },
    }),
  );
}
