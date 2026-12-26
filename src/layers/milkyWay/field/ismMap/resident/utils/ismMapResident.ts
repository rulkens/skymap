import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import type { IsmMapDef } from '../../@types/IsmMapDef';

/** True while the ISM textures are allocated: the field's "on" as a GPU fact. */
export function ismMapResident(ism: Renderer<IsmMapDef>): boolean {
  return ism.resources.textures.cache.has('map');
}
