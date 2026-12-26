import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/labels/pick.wesl?static';

/** One pick rectangle per label, both entry points (`vs`, `vsReversed`) read it. */
export const LABEL_PICK_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
