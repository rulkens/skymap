import type { GridBox } from '../../@types/grid/GridBox';
import type { GridElement } from '../../@types/grid/GridElement';
import type { SimBufferKey } from '../../@types/sim/memory/SimBufferKey';
import type { SimLaneCounts } from '../../@types/sim/SimLaneCounts';
import { UNIFORM_BYTES } from './uniformBytes.constant';
import { HISTOGRAM_FLAGS_BYTES } from './histogramFlagsBytes.constant';
import { HISTOGRAM_BINS } from './histogramBins.constant';
import { simBufferBytes } from './memory/simBufferBytes';
import type { GridBuffers } from '../../@types/sim/GridBuffers';

/**
 * createGridBuffers — allocates the sim's buffers. Call `planGridBudget`
 * first: a buffer over the device's limits throws out of `createBuffer` here,
 * which is exactly the failure the preflight exists to turn into a message.
 */
export function createGridBuffers(
  device: GPUDevice,
  box: GridBox,
  lanes: SimLaneCounts,
  element: GridElement,
): GridBuffers {
  const bytes = simBufferBytes(box.dims, lanes, element);
  // COPY_DST for clearBuffer (reset/clearTrace), COPY_SRC for readback + export.
  const storageUsage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;

  // Sized by the table planGridBudget and the memory readout read, labelled by its key.
  const sized = (key: SimBufferKey): GPUBuffer =>
    device.createBuffer({ label: `mcpm-${key}`, size: bytes[key], usage: storageUsage });

  const buffers = {
    depositA: sized('depositA'),
    depositB: sized('depositB'),
    trace: sized('trace'),
    agentX: sized('agentX'),
    agentY: sized('agentY'),
    agentZ: sized('agentZ'),
    agentPhi: sized('agentPhi'),
    agentTheta: sized('agentTheta'),
    agentWeight: sized('agentWeight'),
    histogram: device.createBuffer({
      label: 'mcpm-histogram',
      size: (HISTOGRAM_BINS + 1) * 4,
      usage: storageUsage,
    }),
    densities: sized('densities'),
    sortDest: sized('sortDest'),
    laneScratch: sized('laneScratch'),
    bucketCounts: sized('bucketCounts'),
    histogramFlags: device.createBuffer({
      label: 'mcpm-histogram-flags',
      size: HISTOGRAM_FLAGS_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
    uniform: device.createBuffer({
      label: 'mcpm-uniforms',
      size: UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
  };

  return {
    ...buffers,
    destroy(): void {
      for (const buffer of Object.values(buffers)) buffer.destroy();
    },
  };
}
