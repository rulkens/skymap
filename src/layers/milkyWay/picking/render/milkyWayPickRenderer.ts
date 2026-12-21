/**
 * milkyWayPickRenderer: the invisible, pick-only billboard that makes the Milky Way clickable.
 * The visible form is the star/dust point cloud, which owns no pick pipeline, so this stamps
 * its identity into the r32uint pick texture instead.
 */

import type { MilkyWayPickRenderer } from '../@types/MilkyWayPickRenderer';
import type { MilkyWayPickRendererOptions } from '../@types/MilkyWayPickRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import PICK_VS from '../../../../services/gpu/shaders/milkyWay/pick/vertex.wesl?static';
import { milkyWayPickPipeline } from './pipelines/milkyWayPickPipeline';

export function createMilkyWayPickRenderer(
  device: GPUDevice,
  opts: MilkyWayPickRendererOptions,
): MilkyWayPickRenderer {
  const { CameraPosUniforms, MilkyWayPickUniforms } = PICK_VS.structs;
  return createRenderer(
    device,
    rendererDef({
      label: 'milkyWayPick',
      pipelines: { pick: milkyWayPickPipeline(opts) },
      resources: {
        camera: uniformBuffer('milky-way-pick-camera', CameraPosUniforms.uniform.size),
        source: uniformBuffer('milky-way-pick-uniform', MilkyWayPickUniforms.uniform.size),
        // One f32 opacity padded to 16 bytes; zero contents, the shader never reads it.
        fade: uniformBuffer('milky-way-pick-fade', 16),
      },
    }),
  );
}
