import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';

/** The velocity cube's 3D texture: `n`³ voxels of RGBA f16 (rgb = km/s, a = overdensity). */
export type FlowCubeRecord = { cube: TextureSpec };
