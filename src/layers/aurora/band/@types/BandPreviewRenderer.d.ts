import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { BandPreviewDef } from './BandPreviewDef';

/** The band preview; draws with `drawBandPreview`, from a band it does not own. */
export type BandPreviewRenderer = Renderer<BandPreviewDef>;
