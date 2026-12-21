import type { Ready } from '../../../../../@types/rendering/Ready';
import { drawFullscreen } from '../../../../../services/gpu/resources/drawFullscreen';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';
import { AERIAL_APPLY_LAYOUT } from '../layouts/aerialApplyLayout';

/**
 * Fog the open pass from inside body `bodyId`'s shell: a full-screen MULTIPLY + ADD pair (or
 * one dual-source draw) branching on `depthView`, `foreground:0`'s depth as a sampled texture
 * (geometry rays read the volume at their distance, sky rays the sky-view LUT). Reads the
 * record `writeAerialPerspectiveUniforms` wrote this frame; writes no buffer.
 */
export function drawAerialPerspective(
  pass: GPURenderPassEncoder,
  atmosphere: Ready<AtmosphereDef>,
  bodyId: string,
  depthView: GPUTextureView,
): void {
  const { device, pipelines } = atmosphere;
  const { aerial } = ensureAtmosphereBundle(atmosphere, bodyId);
  if (aerial.applyGroup === null || aerial.applyGroup.depthView !== depthView) {
    aerial.applyGroup = {
      depthView,
      group: device.createBindGroup({
        label: `atmosphere-aerial-bg-${bodyId}`,
        layout: bindGroupLayout(device, AERIAL_APPLY_LAYOUT),
        entries: [...aerial.applyEntries, { binding: 8, resource: depthView }],
      }),
    };
  }
  // MULTIPLY strictly before ADD: the multiply draw scales whatever is already in the
  // target, so running it second would attenuate this pass's own in-scatter by its own transmittance.
  drawFullscreen(pass, pipelines.aerialApply, aerial.applyGroup.group);
  if (pipelines.aerialApplyAdd)
    drawFullscreen(pass, pipelines.aerialApplyAdd, aerial.applyGroup.group);
}
