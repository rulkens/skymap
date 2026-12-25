import { STRUCTURE_IDS } from '../../../../../data/structure/structureIds';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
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
    STRUCTURE_IDS.map((id) => {
      const initial = new Float32Array(MARKER_SOURCE_UNIFORMS.size >> 2);
      writeUniforms(MARKER_SOURCE_UNIFORMS, initial, {
        sourceCode: codeOf(id),
        sbBoost: 0,
        falloffHalfMpc: 0,
        glowScale: 0,
      });
      return [`source-${id}`, uniformBuffer(MARKER_SOURCE_UNIFORMS.size, { initial })];
    }),
  ) as StructureMarkerSourceSpecs;
}
