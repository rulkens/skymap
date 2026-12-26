/**
 * flowFieldMetaFromCube: map a decoded velocity cube to its `FlowFieldMeta`. Pure, device-free.
 * Throws unless the cube is 4-channel with `velocityStats` (the in-memory `value_kind = 1`):
 * anything else can't drive the speed / seeding normalisation.
 * This is where the flow cube's `unit` becomes Mpc, for the app and the flow workbench alike.
 */

import type { FlowFieldMeta } from '../@types/FlowFieldMeta';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import { VOLUME_UNIT_TO_MPC } from '../../../../../packages/shared/src/data/volume/volumeUnitToMpc';

export function flowFieldMetaFromCube(cube: ScalarCube): FlowFieldMeta {
  if (cube.channels !== 4 || cube.velocityStats === undefined) {
    throw new Error(
      `flowFieldMetaFromCube: expected a velocity field (channels === 4 with velocityStats), ` +
        `got channels === ${cube.channels}, velocityStats ` +
        `${cube.velocityStats === undefined ? 'absent' : 'present'}.`,
    );
  }

  const toMpc = VOLUME_UNIT_TO_MPC[cube.unit];
  return {
    n: cube.dims[0],
    origin: [cube.origin[0] * toMpc, cube.origin[1] * toMpc, cube.origin[2] * toMpc],
    voxelSizeMpc: cube.voxelSize * toMpc,
    frameKind: cube.frameKind,
    deltaMin: cube.valueMin,
    deltaMax: cube.valueMax,
    speedKmsMax: cube.velocityStats.speedKmsMax,
    speedKmsP99: cube.velocityStats.speedKmsP99,
    deltaP99: cube.velocityStats.deltaP99,
  };
}
