import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { UpsampleRenderer } from '../../../@types/rendering/UpsampleRenderer';
import type { BandBakeParams } from '../band/@types/BandBakeParams';
import type { BandHolder } from '../band/@types/BandHolder';
import type { BandPreviewRenderer } from '../band/@types/BandPreviewRenderer';
import type { BandSeed } from '../band/@types/BandSeed';
import type { BandBakeRenderer } from '../bandBake/@types/BandBakeRenderer';
import type { AuroraRenderer } from '../curtains/@types/AuroraRenderer';
import type { OvalFrame } from '../oval/@types/OvalFrame';

/**
 * The aurora Layer's whole runtime: the curtain raymarcher, the slot that bakes its band
 * pattern, the blit that adds the march to HDR, and the debug preview of the band.
 */
export type AuroraRuntime = {
  readonly renderer: AuroraRenderer;
  readonly bandBake: BandBakeRenderer;
  /** Fills the renderer's blue-noise mask; the march waits for it. */
  readonly jitterMaskSlot: AssetSlot<ArrayBuffer, void>;
  readonly bandSlot: AssetSlot<BandSeed, BandBakeParams>;
  /** The band `bandSlot` baked last, null before the first bake and after a release. */
  readonly band: BandHolder;
  /** The bake parameters the settings hold now, read at call time. */
  readonly bandParams: () => BandBakeParams;
  readonly upsample: UpsampleRenderer;
  readonly preview: BandPreviewRenderer;
  /** `meanBandActivity` of the forecast: the stage the preview follows. */
  readonly bandActivity: number;
  /** `OvalBandTable.frames`: the northern oval's chart, then the southern one's. */
  readonly ovalFrames: readonly [OvalFrame, OvalFrame];
};
