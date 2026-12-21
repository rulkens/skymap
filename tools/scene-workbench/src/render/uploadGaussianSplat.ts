import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { ParsedGaussianSplats } from '../scene/parseSplats';
import type { SplatGpuAsset } from './renderResources';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { storageBuffer } from '../../../../src/services/gpu/resources/storageBuffer';
import { vertexBuffer } from '../../../../src/services/gpu/resources/vertexBuffer';

/**
 * Uploads a parsed `splats.bin` as the three buffers the splat pipeline binds.
 * `records`/`sh1` are views onto the downloaded buffer, so `writeBuffer` gets
 * the view (the header sits in front of it). `order` starts as the identity
 * permutation, and `drawCount` the full count to match: the first frame then
 * draws in on-disk order rather than nothing, before the sort has ever run.
 */
export function uploadGaussianSplat(gpu: GpuContext, parsed: ParsedGaussianSplats): SplatGpuAsset {
  const { splatCount, shDegree, records, positionsM, boundsM } = parsed;

  const upload = (block: Uint8Array, label: string): GPUBuffer =>
    createResource(gpu.device, storageBuffer(block.byteLength, { initial: block }), label);
  const data = upload(records, `scene-workbench-splats-${splatCount}`);
  const sh1 =
    parsed.sh1 === null ? null : upload(parsed.sh1, `scene-workbench-splats-sh1-${splatCount}`);

  const identity = new Uint32Array(splatCount);
  for (let i = 0; i < splatCount; i++) identity[i] = i;
  const order = createResource(
    gpu.device,
    vertexBuffer(identity.byteLength, identity),
    `scene-workbench-splats-order-${splatCount}`,
  );

  return {
    kind: 'gaussianSplat',
    data,
    sh1,
    order,
    positionsM,
    boundsM,
    drawCount: splatCount,
    splatCount,
    shDegree,
    dispose: () => {
      data.destroy();
      sh1?.destroy();
      order.destroy();
    },
  };
}
