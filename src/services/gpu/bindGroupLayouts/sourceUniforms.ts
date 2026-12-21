import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../shaders/galaxyCatalog/points/colorFragment.wesl?static';

/** The points' `@group(2)` SourceUniforms, shared by the colour and pick pipelines so each per-source bind group is valid for either. */
export const SOURCE_UNIFORMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 2);
