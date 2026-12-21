import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/contactShadow/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/contactShadow/fragment.wesl?static';

export const MESH_CONTACT_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
