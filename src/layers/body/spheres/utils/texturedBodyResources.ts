import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { TexturedBodyResourceSpecs } from '../@types/TexturedBodyResourceSpecs';
import { keyed } from '../../../../services/gpu/resources/keyed';
import { mapLayers } from '../../../../services/gpu/resources/mapLayers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TEXTURED_BODY_MAP_KINDS } from '../data/texturedBodyMapKinds';
import { TEXTURED_BODY_MAP_SAMPLER } from '../data/texturedBodyMapSampler';
import { TEXTURED_BODY_UNIFORMS } from '../data/texturedBodyUniforms';
import { TEXTURED_BODY_LAYOUT } from '../render/layouts/texturedBodyLayout';

/** The mesh, and the maps + uniform buffer a body gets on its first touch. */
export function texturedBodyResources(mesh: MeshBuffersSpec): TexturedBodyResourceSpecs {
  return {
    mesh,
    scratch: scratch('texturedBody-scratch', { floats: TEXTURED_BODY_UNIFORMS.size / 4 }),
    bodies: keyed('texturedBody', (id) => ({
      maps: mapLayers(`texturedBody-${id}`, {
        maps: TEXTURED_BODY_MAP_KINDS,
        layout: TEXTURED_BODY_LAYOUT,
        sampler: TEXTURED_BODY_MAP_SAMPLER,
      }),
      uniforms: uniformBuffer(`texturedBody-uniform-${id}`, TEXTURED_BODY_UNIFORMS.size),
    })),
  };
}
