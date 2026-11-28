import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** One mip of a block-compressed 3D texture: a 75-wide mip in 6x6 blocks is 13 blocks, 78 texels,
 *  wide on the GPU, so the file and the writeTexture extent both round x and y up to whole blocks. */
export function blockAlignedLevel(
  dims: Vec3,
  blockEdge: number,
  bytesPerTexel: number,
): { copyDims: Vec3; byteLength: number } {
  const [bx, by] = [Math.ceil(dims[0] / blockEdge), Math.ceil(dims[1] / blockEdge)];
  const blockBytes = Math.round(bytesPerTexel * blockEdge * blockEdge);
  return {
    copyDims: [bx * blockEdge, by * blockEdge, dims[2]],
    byteLength: bx * by * dims[2] * blockBytes,
  };
}
