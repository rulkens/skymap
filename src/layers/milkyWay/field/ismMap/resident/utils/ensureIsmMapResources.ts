import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_TEXTURES } from '../../render/textures/ismTextures';
import type { IsmTextureName } from '../../@types/IsmTextureName';
import { ismTexture } from './ismTexture';

/** The field's on edge: allocates every ISM texture so the first stage row finds them resident. Idempotent. */
export function ensureIsmMapResources(ism: Renderer<IsmMapDef>): void {
  for (const name of Object.keys(ISM_TEXTURES) as IsmTextureName[]) ismTexture(ism, name);
}
