/** One map kind in a `MapLayersSpec`: its texture binding and the 1x1 texel standing in until a map lands. */
export type MapLayerRow = {
  readonly binding: number;
  /** One byte per channel of the kind's format (`bodyTextureFormat`). */
  readonly placeholder: readonly number[];
};
