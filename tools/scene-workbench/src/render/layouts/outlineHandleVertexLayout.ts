import { vertexLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import vsCode from '../shaders/outlineOverlay/vertex.wesl?static';

/** One instance per corner handle: its position in metres, then its width in device px. */
export const OUTLINE_HANDLE_VERTEX_LAYOUT = [
  vertexLayoutOf(vsCode, 'vsHandle', { stepMode: 'instance' }),
] as const;
