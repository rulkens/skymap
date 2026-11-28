/** One mip of the OCT volume in one format: `copyDims` is the writeTexture extent (x, y rounded up
 *  to whole blocks, the texture's physical mip size), `byteLength` the file's exact size. */
export type EyeRetinaOctLevelFile = {
  readonly file: string;
  readonly copyDims: readonly [number, number, number];
  readonly byteLength: number;
};
