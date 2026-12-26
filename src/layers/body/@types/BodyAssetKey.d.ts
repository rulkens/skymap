import type { BodyTextureSlotKey } from './BodyTextureSlotKey';

/** The asset rows this Layer authors: the packed texture atlas, Earth's cube-sphere mesh and one per body-surface texture. */
export type BodyAssetKey = 'bodyTextureAtlas' | 'earthMesh' | BodyTextureSlotKey;
