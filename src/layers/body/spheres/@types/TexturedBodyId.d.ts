import type { BodyTextureId } from '../../../../@types/data/BodyTextureId';

/** A textured sphere body the shared textured-sphere renderer owns: every `BodyTextureId` but Earth, whose atmosphere and specular path is its own renderer. */
export type TexturedBodyId = Exclude<BodyTextureId, 'earth'>;
