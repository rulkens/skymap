import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { CellColourId } from './CellColourId';

/** What one cell draw shows: its file's Model toggles by part id (a part not named is not drawn),
 * the palette's colours (sRGB hex), the cut (all zero for none) in the frame the renderer lights
 * in, and whether the nucleus is filled with chromatin (its envelope then a film), and whether its
 * neighbours, once given, show. */
export type CellDrawFlags = {
  readonly parts: Readonly<Record<string, boolean>>;
  readonly colours: Readonly<Record<CellColourId, `#${string}`>>;
  readonly clipPlane: NonNullable<EyeDrawFlags['clipPlane']>;
  readonly chromatin: boolean;
  readonly neighbours: boolean;
};
