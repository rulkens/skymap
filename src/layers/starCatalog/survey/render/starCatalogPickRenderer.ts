/**
 * starCatalogPickRenderer — the r32uint pick twin of `starCatalogRenderer`. It
 * draws the frame cut's LEAF list (an aggregate has no single star to name),
 * stamping `(pickCode << 26) | recordIdx`; a leaf is listed only while
 * on screen with fade above zero, so what clicks is what drew. Records and lists are
 * the visual renderer's (`pickResources`); layouts are the shared specs; it owns only its
 * `StarUniforms` (`pickPass = 1`), since a pick draw writing the visual camera
 * buffer would race at submit. Depth-tested in the NEAR0 slab's convention.
 */

import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { StarCatalogPickRenderer } from '../@types/StarCatalogPickRenderer';
import type { StarCatalogPickResources } from '../@types/StarCatalogPickResources';
import type { StarCatalogPickDrawArgs } from '../@types/StarCatalogPickDrawArgs';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { STAR_CAMERA_LAYOUT, starCatalogPickPipeline } from './starCatalogPipelines';
import { writeCameraPrefix } from '../../../../services/gpu/lib/cameraUniforms';
import {
  STAR_UNIFORM_BYTES,
  SIZE_PX_FLOAT_INDEX,
  BRIGHTNESS_FLOAT_INDEX,
  GLOW_OVERLAP_FLOAT_INDEX,
  PICK_PASS_U32_INDEX,
  PICK_CODE_U32_INDEX,
  writeStarFocus,
} from './starCatalogLayout';

export function createStarCatalogPickRenderer(
  device: GPUDevice,
  resources: StarCatalogPickResources,
  /** The NEAR0 slab's depth convention (`SLAB_REVERSED_Z`). */
  reversedZ: boolean,
  /** The survey's pick code; one survey source, so it is written once here. */
  pickCode: number,
): StarCatalogPickRenderer {
  const spec = starCatalogPickPipeline(reversedZ);

  const uniformBuffer = device.createBuffer({
    label: 'star-catalog-pick-uniform',
    size: STAR_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const uniformBindGroup = device.createBindGroup({
    label: 'star-catalog-pick-uniform-bg',
    layout: bindGroupLayout(device, STAR_CAMERA_LAYOUT),
    entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });
  // Two typed views over ONE buffer: the struct mixes f32 with the u32
  // `pickPass`, which must be the integer 1, not a float's bit pattern.
  const uniformScratch = new ArrayBuffer(STAR_UNIFORM_BYTES);
  const uniformF32 = new Float32Array(uniformScratch);
  const uniformU32 = new Uint32Array(uniformScratch);
  uniformU32[PICK_PASS_U32_INDEX] = 1;
  uniformU32[PICK_CODE_U32_INDEX] = pickCode;
  // The pick fragment ignores intensity; 1.0 keeps the shared vertex math finite.
  uniformF32[BRIGHTNESS_FLOAT_INDEX] = 1.0;
  uniformF32[GLOW_OVERLAP_FLOAT_INDEX] = 1.0;

  function draw(pass: GPURenderPassEncoder, args: StarCatalogPickDrawArgs): void {
    const recordsBindGroup = resources.recordsBindGroup(args.source);
    const leaves = resources.leafDraw(args.source);
    if (recordsBindGroup === null || leaves === null) return;

    // Source-independent, so the repeated write per source is idempotent.
    writeCameraPrefix(uniformF32, args.vp, args.viewportPx, args.pxPerRad);
    uniformF32[SIZE_PX_FLOAT_INDEX] = args.sizePx;
    writeStarFocus(uniformF32, args.focus);
    device.queue.writeBuffer(uniformBuffer, 0, uniformScratch);

    pass.setPipeline(pipeline(device, spec));
    pass.setBindGroup(0, uniformBindGroup);
    pass.setBindGroup(1, leaves.bindGroup);
    pass.setBindGroup(2, recordsBindGroup);
    pass.drawIndirect(leaves.indirect, leaves.indirectOffset);
  }

  function destroy(): void {
    uniformBuffer.destroy();
  }

  const renderer: StarCatalogPickRenderer = {
    label: 'starCatalogPickRenderer',
    draw,
    pipelineSpecs: [spec],
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
