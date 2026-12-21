import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** One SourceUniforms buffer per category, holding its pick code. */
export type StructureMarkerSourceSpecs = {
  readonly [K in StructureId as `source-${K}`]: UniformBufferSpec;
};
