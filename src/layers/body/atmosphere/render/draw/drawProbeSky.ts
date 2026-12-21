import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { drawFullscreen } from '../../../../../services/gpu/resources/drawFullscreen';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';
import { AERIAL_APPLY_LAYOUT } from '../layouts/aerialApplyLayout';

/**
 * The sky alone, for a mesh probe's capture face: the apply's MULTIPLY + ADD pair with every
 * pixel on the sky branch (the far placeholder is the depth it reads), through the probe's
 * own uniform record and pipelines that carry the capture's depth format. A capture face is
 * its own submit, so one buffer per body serves all six faces in turn.
 */
export const drawProbeSky: DrawFn<
  AtmosphereDef,
  [bodyId: string, uniforms: Float32Array, farDepthView: GPUTextureView]
> = (pass, atmosphere, bodyId, uniforms, farDepthView) => {
  const { device, pipelines } = atmosphere;
  const { aerial } = ensureAtmosphereBundle(atmosphere, bodyId);
  device.queue.writeBuffer(aerial.probeSkyUniformBuffer, 0, uniforms);
  if (aerial.probeSkyGroup === null || aerial.probeSkyGroup.depthView !== farDepthView) {
    aerial.probeSkyGroup = {
      depthView: farDepthView,
      group: device.createBindGroup({
        label: `atmosphere-probe-sky-bg-${bodyId}`,
        layout: bindGroupLayout(device, AERIAL_APPLY_LAYOUT),
        entries: [
          { binding: 0, resource: { buffer: aerial.probeSkyUniformBuffer } },
          ...aerial.applyEntries.filter((entry) => entry.binding !== 0),
          { binding: 8, resource: farDepthView },
        ],
      }),
    };
  }
  drawFullscreen(pass, pipelines.probeSkyMultiply, aerial.probeSkyGroup.group);
  drawFullscreen(pass, pipelines.probeSkyAdd, aerial.probeSkyGroup.group);
};
