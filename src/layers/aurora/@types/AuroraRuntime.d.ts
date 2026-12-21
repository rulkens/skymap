/** The aurora Layer's whole runtime: the curtain raymarcher, the slot that bakes its band
 *  pattern, the blit that adds the march to HDR, and the debug preview of the band. */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { AdditiveUpsample } from '../../../@types/rendering/AdditiveUpsample';
import type { BandSeed } from '../band/@types/BandSeed';
import type { BandBakeParams } from '../band/@types/BandBakeParams';
import type { BandPreviewRenderer } from '../band/@types/BandPreviewRenderer';
import type { AuroraRenderer } from '../curtains/@types/AuroraRenderer';

export type AuroraRuntime = {
  readonly renderer: AuroraRenderer;
  readonly bandSlot: AssetSlot<BandSeed, BandBakeParams>;
  /** The bake parameters the settings hold now, read at call time. */
  readonly bandParams: () => BandBakeParams;
  readonly upsample: AdditiveUpsample;
  readonly preview: BandPreviewRenderer;
  /** `meanBandActivity` of the forecast: the stage the preview follows. */
  readonly bandActivity: number;
};
