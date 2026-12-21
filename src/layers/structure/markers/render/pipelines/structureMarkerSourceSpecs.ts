import { STRUCTURE_IDS } from '../../../../../data/structure/structureIds';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import type { StructureMarkerSourceSpecs } from '../../@types/StructureMarkerSourceSpecs';
import { MARKER_SOURCE_UNIFORMS } from '../../data/structureMarkerSourceUniforms.constants';

/** One `SourceUniforms` block per structure category: the ring-pick fragment reads its pick code at group 2. */
export const STRUCTURE_MARKER_SOURCE_SPECS = Object.fromEntries(
  STRUCTURE_IDS.map((id) => [
    `source-${id}`,
    uniformBuffer(`structure-marker-source-${id}`, MARKER_SOURCE_UNIFORMS.size),
  ]),
) as StructureMarkerSourceSpecs;
