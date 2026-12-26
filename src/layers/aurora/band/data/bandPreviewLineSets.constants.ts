import type { BandPreviewLineSetValues } from '../@types/BandPreviewLineSetValues';

/** `LineSet` in `bandPreview/io.wesl`; a negative stage draws the one the strip shows. */
export const SEEDED_LINE_SET: BandPreviewLineSetValues = { rgb: [0.09, 0.09, 0.11], stage: 0 };
export const SHOWN_LINE_SET: BandPreviewLineSetValues = { rgb: [0.34, 0.33, 0.27], stage: -1 };
