import type { GridBox } from '../../../@types/grid/GridBox';
import type { GridBudget } from '../../../@types/sim/memory/GridBudget';
import type { GridElement } from '../../../@types/grid/GridElement';
import type { SimLaneCounts } from '../../../@types/sim/SimLaneCounts';
import { bufferLimitBytes } from './bufferLimitBytes';
import { BYTES_PER_ELEMENT } from '../bytesPerElement.constant';
import { bufferBytesForDims } from './bufferBytesForDims';
import { GRID_DIM_STEP } from '../../grid/gridDimStep.constant';
import { simBufferBytes } from './simBufferBytes';

/**
 * planGridBudget — the pre-allocation verdict on a grid + agent configuration.
 *
 * `lanes` carries the catalog points that share the agent buffers with the free
 * agents. Each buffer of `simBufferBytes` is checked against `bufferLimitBytes`,
 * in allocation order.
 */
export function planGridBudget(
  box: GridBox,
  lanes: SimLaneCounts,
  element: GridElement,
  limits: Pick<GPUSupportedLimits, 'maxBufferSize' | 'maxStorageBufferBindingSize'>,
): GridBudget {
  const limitBytes = bufferLimitBytes(limits);
  const perBufferBytes = simBufferBytes(box.dims, lanes, element);

  const offender = Object.entries(perBufferBytes).find(([, bytes]) => bytes > limitBytes);
  if (offender === undefined) return { perBufferBytes, refusal: null };

  // At a fixed aspect ratio the voxel count scales with the cube of the long
  // axis, so the fitting axis follows from the ratio of limit to grid bytes.
  const gridBytes = bufferBytesForDims(box.dims, BYTES_PER_ELEMENT[element]);
  const longAxis = Math.max(box.dims[0], box.dims[1], box.dims[2]);
  const fittingAxis = longAxis * Math.cbrt(limitBytes / gridBytes);
  const maxLongAxis = Math.floor(fittingAxis / GRID_DIM_STEP) * GRID_DIM_STEP;

  return {
    perBufferBytes,
    refusal: { buffer: offender[0], requestedBytes: offender[1], limitBytes, maxLongAxis },
  };
}
