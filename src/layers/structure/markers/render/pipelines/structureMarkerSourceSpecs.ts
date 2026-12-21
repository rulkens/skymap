import { STRUCTURE_IDS } from '../../../../../data/structure/structureIds';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { uniformBytes } from '../../../../../utils/gpu/uniformBytes';
import type { StructureMarkerRendererOptions } from '../../@types/StructureMarkerRendererOptions';
import type { StructureMarkerSourceSpecs } from '../../@types/StructureMarkerSourceSpecs';
import { MARKER_SOURCE_UNIFORMS } from '../uniforms/structureMarkerSourceUniforms';

/**
 * One `SourceUniforms` block per structure category, holding its pick code (fixed for the
 * renderer's life) at group 2. Only the ring-pick fragment reads it, and only the code.
 */
export function structureMarkerSourceSpecs(
  codeOf: StructureMarkerRendererOptions['codeOf'],
): StructureMarkerSourceSpecs {
  return Object.fromEntries(
    STRUCTURE_IDS.map((id) => [
      `source-${id}`,
      uniformBuffer(`structure-marker-source-${id}`, MARKER_SOURCE_UNIFORMS.size, {
        initial: uniformBytes(MARKER_SOURCE_UNIFORMS, {
          sourceCode: codeOf(id),
          sbBoost: 0,
          falloffHalfMpc: 0,
        }),
      }),
    ]),
  ) as StructureMarkerSourceSpecs;
}
