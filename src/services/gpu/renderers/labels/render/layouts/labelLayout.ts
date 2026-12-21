import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';
import VERTEX_OCCLUDE from '../../../../shaders/labels/vertexOcclude.wesl?static';
import FRAGMENT from '../../../../shaders/labels/fragment.wesl?static';
import FRAGMENT_OCCLUDE from '../../../../shaders/labels/fragmentOcclude.wesl?static';
import VERTEX_OCCLUDE_MASK from '../../../../shaders/labels/vertexOccludeMask.wesl?static';
import FRAGMENT_OCCLUDE_MASK from '../../../../shaders/labels/fragmentOccludeMask.wesl?static';

export const LABEL_LAYOUT = bindGroupLayoutOf(
  [VERTEX, VERTEX_OCCLUDE, FRAGMENT, FRAGMENT_OCCLUDE, VERTEX_OCCLUDE_MASK, FRAGMENT_OCCLUDE_MASK],
  0,
);
