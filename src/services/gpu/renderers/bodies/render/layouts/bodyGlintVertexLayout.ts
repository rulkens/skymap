import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/bodyGlint/vertex.wesl?static';

/** One instance per sub-pixel body glint: position, colour, brightness. */
export const BODY_GLINT_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
