/**
 * The split-sum environment BRDF as fetched: the size and format `tools/lut/buildEnvBrdfLut.ts`
 * writes in `envBrdf.json` (`tools/` types are not importable from `src/`) and the texels of
 * `envBrdf.bin`.
 */
export type EnvBrdfTable = {
  readonly width: number;
  readonly height: number;
  readonly format: 'rg16float';
  readonly texels: Uint8Array;
};
