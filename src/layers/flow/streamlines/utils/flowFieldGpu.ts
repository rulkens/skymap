import type { FlowFieldGpu } from '../@types/FlowFieldGpu';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';

/** The committed cube, or null before the first upload and after `clearFlowField`. */
export function flowFieldGpu(flow: FlowFieldRenderer): FlowFieldGpu | null {
  return flow.resources.field.get('field') ?? null;
}
