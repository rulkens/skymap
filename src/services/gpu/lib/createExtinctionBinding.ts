/**
 * createExtinctionBinding — one per star Layer, shared by its pipelines (an explicit layout, so a
 * group built here binds in each). R_V is frame-wide, so one kRgb buffer serves every view of a
 * frame; it is rewritten only when R_V moves. FRAGMENT too, for a consumer that dims per fragment.
 */

import type { ExtinctionBinding } from '../../../@types/rendering/ExtinctionBinding';
import type { SlabView } from '../../../@types/engine/frame/SlabView';
import { EXTINCTION_TARGET_ID } from '../../../data/rendering/extinctionTarget';
import { extinctionKRgb } from '../../../utils/rendering/extinctionKRgb';
import { createExtinctionPlaceholder } from './createExtinctionPlaceholder';

const KRGB_BYTES = 16;

export function createExtinctionBinding(device: GPUDevice, label: string): ExtinctionBinding {
  const stages = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const layout = device.createBindGroupLayout({
    label: `${label}-extinction-bgl`,
    entries: [
      { binding: 0, visibility: stages, texture: { sampleType: 'uint' } },
      { binding: 1, visibility: stages, buffer: { type: 'uniform' } },
    ],
  });
  const placeholder = createExtinctionPlaceholder(device, label);
  const placeholderView = placeholder.createView();
  const kRgbBuffer = device.createBuffer({
    label: `${label}-extinction-krgb`,
    size: KRGB_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  let writtenRv: number | null = null;
  // Keyed by the row's view: a reallocated row hands a new one, and its old group is collected.
  const groups = new WeakMap<GPUTextureView, GPUBindGroup>();

  function bindGroupFor(view: SlabView, rv: number): GPUBindGroup {
    if (rv !== writtenRv) {
      device.queue.writeBuffer(kRgbBuffer, 0, new Float32Array([...extinctionKRgb(rv), 0]));
      writtenRv = rv;
    }
    const row = view.sampledColour?.(EXTINCTION_TARGET_ID) ?? placeholderView;
    let group = groups.get(row);
    if (group === undefined) {
      group = device.createBindGroup({
        label: `${label}-extinction-bg`,
        layout,
        entries: [
          { binding: 0, resource: row },
          { binding: 1, resource: { buffer: kRgbBuffer } },
        ],
      });
      groups.set(row, group);
    }
    return group;
  }

  function destroy(): void {
    placeholder.destroy();
    kRgbBuffer.destroy();
  }

  return { layout, bindGroupFor, destroy };
}
