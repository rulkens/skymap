import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { COSMO, NEAR0 } from '../../../../services/engine/frame/slabs';

export type StructureMarkerRendererOptions = {
  /** The halo and ring colour format: the HDR offscreen (`rgba16float`), NOT the canvas's. */
  readonly targetFormat: GPUTextureFormat;
  /**
   * The slab this instance draws and picks in. NEAR0 ranks the pick in a fixed band above the
   * star bands; COSMO keeps true depth so rings compete with galaxies.
   */
  readonly slab: typeof NEAR0 | typeof COSMO;
  /** Each category's pick code, written into its SourceUniforms for `ringPick.wesl`. */
  readonly codeOf: (category: StructureId) => number;
};
