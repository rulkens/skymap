/** One instanced draw of the chromatin (`planChromatinDraw`): its family and level
 * as `baseVertex / CHROMATIN_CORNERS` (retinalCells/chromatin/item.wesl decodes it), and its run of
 * entries as `firstInstance` and `instanceCount`, both whole multiples of the items per entry. */
export type ChromatinDraw = {
  readonly baseVertex: number;
  readonly firstInstance: number;
  readonly instanceCount: number;
};
