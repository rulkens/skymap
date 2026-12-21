import type { OutlineStage } from '../../../@types/OutlineStage';

/** The stage under `name`, grown (the old buffer destroyed) until it holds `floats`; contents are the caller's to fill and `uploadOutlineStage`. */
export function stageOutlineFloats(
  device: GPUDevice,
  stages: Map<string, OutlineStage>,
  name: 'edges' | 'corners',
  floats: number,
): OutlineStage {
  const held = stages.get(name);
  if (held !== undefined && held.data.length >= floats) return held;
  held?.buffer.destroy();
  const grown: OutlineStage = {
    buffer: device.createBuffer({
      label: `scene-outline-overlay-${name}`,
      size: floats * Float32Array.BYTES_PER_ELEMENT,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    }),
    data: new Float32Array(floats),
  };
  stages.set(name, grown);
  return grown;
}
