import VERTEX from '../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';

/** `SourceUniforms` (`lib/sourceUniforms.wesl`): the pick code and the per-source brightness calibration. */
export const GALAXY_SOURCE_LAYOUT = VERTEX.structs.SourceUniforms.uniform;
