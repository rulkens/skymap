import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';

/** A segment's `a` end and its `b` end, both read from one buffer. */
export const SAMPLED_TRAIL_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance', fields: ['aHi', 'aLo'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance', fields: ['bHi', 'bLo'] }),
] as const;
