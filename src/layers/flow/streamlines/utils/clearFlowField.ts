import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import { flowFieldGpu } from './flowFieldGpu';

/** Frees the velocity texture; dispatch and draw no-op until the next upload. */
export function clearFlowField(flow: FlowFieldRenderer): void {
  flowFieldGpu(flow)?.field.texture.destroy();
  flow.resources.field.delete('field');
}
