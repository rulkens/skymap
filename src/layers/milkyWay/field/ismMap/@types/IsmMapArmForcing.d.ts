/**
 * The arm-forcing field the fluid step reads as an R32F texture: ISM_MAP_AZ x ISM_MAP_RINGS texels,
 * or empty when the fluid generator is off. Read-only: the builder memoises and shares it.
 */
export type IsmMapArmForcing = Float32Array;
