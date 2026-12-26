import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/starPointPick.wesl?static';

/** The point pick record plus the forced class band `vsGlint` reads. */
export const BODY_PICK_GLINT_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vsGlint', { stepMode: 'instance' }),
] as const;
