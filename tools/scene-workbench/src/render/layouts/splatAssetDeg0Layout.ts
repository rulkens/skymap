import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/splat/vertex.wesl?static';

/** Per entry point: `vs_deg0` never touches `sh1`, and WebGPU validates a layout only against what the entry statically uses. */
export const SPLAT_ASSET_DEG0_LAYOUT = bindGroupLayoutOf(VERTEX, 1, {}, { entry: 'vs_deg0' });
