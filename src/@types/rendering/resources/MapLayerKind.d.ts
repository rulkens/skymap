import type { TextureKind } from '../../data/TextureKind';

/** A `MapLayersSpec` row key: a body-texture kind, or the radial `ring` alpha strip (sRGB, never mipped). */
export type MapLayerKind = TextureKind | 'ring';
