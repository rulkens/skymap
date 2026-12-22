import type { Resourced } from '../../../../@types/rendering/Resourced';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import type { BandBakeDef } from '../@types/BandBakeDef';
import type { BandGrid } from '../@types/BandGrid';
import type { PressureLevel } from '../@types/PressureLevel';

/** A grid and its pressure pyramid, halved until it is one row, made on first ask. */
export function bandGridOf(
  baker: Resourced<BandBakeDef>,
  name: string,
  size: readonly [number, number],
  flow: GPUBuffer,
  velocity: readonly [GPUBuffer, GPUBuffer],
): BandGrid {
  const levels: PressureLevel[] = [];
  for (let [across, rows] = size; rows >= 1; across /= 2, rows /= 2) {
    const { uniform, cellsA, cellsB } = resourcesFor(
      baker.device,
      baker.resources.levels,
      `${name}-${levels.length}`,
      { size: [across, rows] },
    );
    levels.push({ size: [across, rows], uniform, cells: [cellsA, cellsB] });
  }
  return { size, flow, levels, velocity };
}
