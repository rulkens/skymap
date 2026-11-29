import type { LabelSide } from './LabelSide';
import type { LayoutAnchor } from './LayoutAnchor';

/** One label as the layout sees it: where its candidate anchors land and how wide its text is. */
export type LayoutInput = {
  readonly id: string;
  /** At least one. */
  readonly anchors: readonly LayoutAnchor[];
  readonly widthPx: number;
  /** Its side and anchor last frame; keeps a label from flipping on a small swing. */
  readonly previous: { readonly side: LabelSide; readonly anchorIndex: number } | null;
};
