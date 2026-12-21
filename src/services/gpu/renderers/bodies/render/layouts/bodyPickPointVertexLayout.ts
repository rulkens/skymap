import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/starPointPick.wesl?static';

/** The scene-star point pick record: camera-relative position, packed id. */
export const BODY_PICK_POINT_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
