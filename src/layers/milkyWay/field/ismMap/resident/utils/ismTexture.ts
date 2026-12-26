import type { Resourced } from '../../../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import type { IsmTextureName } from '../../@types/IsmTextureName';

/** The named ISM texture, allocated on first ask; `ensureIsmMapResources` pre-asks them all. */
export function ismTexture(ism: Resourced<IsmMapDef>, name: IsmTextureName): GPUTexture {
  return resourcesFor(ism.device, ism.resources.textures, name).texture;
}
