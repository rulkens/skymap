import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { TexturedBodyId } from '../@types/TexturedBodyId';
import type { TexturedBodyResourceSpecs } from '../@types/TexturedBodyResourceSpecs';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { BODY_TEXTURE_REGISTRY } from '../../textures/data/bodyTextureRegistry';
import { TEXTURED_BODY_MAP_KINDS } from '../data/texturedBodyMapKinds';
import { TEXTURED_BODY_MAP_SAMPLER } from '../data/texturedBodyMapSampler';
import { TEXTURED_BODY_UNIFORMS } from '../data/texturedBodyUniforms';
import { TEXTURED_BODY_LAYOUT } from '../render/layouts/texturedBodyLayout';

/** The mesh, plus a maps spec and a uniform buffer spec for every textured body (the registry's rows but Earth). */
export function texturedBodyResources(mesh: MeshBuffersSpec): TexturedBodyResourceSpecs {
  const specs: Record<string, unknown> = { mesh };
  for (const id of Object.keys(BODY_TEXTURE_REGISTRY) as (TexturedBodyId | 'earth')[]) {
    if (id === 'earth') continue;
    specs[`${id}Maps`] = mapLayers(`texturedBody-${id}`, {
      maps: TEXTURED_BODY_MAP_KINDS,
      layout: TEXTURED_BODY_LAYOUT,
      sampler: TEXTURED_BODY_MAP_SAMPLER,
    });
    specs[`${id}Uniforms`] = uniformBuffer(
      `texturedBody-uniform-${id}`,
      TEXTURED_BODY_UNIFORMS.size,
    );
  }
  return specs as TexturedBodyResourceSpecs;
}
