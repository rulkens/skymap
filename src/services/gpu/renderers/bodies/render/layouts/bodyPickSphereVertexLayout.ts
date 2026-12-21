import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/spherePick.wesl?static';

/** The unit-sphere proxy mesh the sphere pick inflates. */
export const BODY_PICK_SPHERE_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
] as const;
