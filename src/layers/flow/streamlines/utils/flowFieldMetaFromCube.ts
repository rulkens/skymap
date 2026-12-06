/**
 * flowFieldMetaFromCube — map a decoded velocity cube to its `FlowFieldMeta`.
 *
 * Pure and device-free so the mapping is unit-testable without a `GPUDevice`.
 * Throws if the cube is not a velocity + overdensity field — i.e. anything but
 * a 4-channel cube carrying `velocityStats` (the in-memory mirror of the SCFD
 * `value_kind = 1` discriminator).  A plain scalar density cube, or a bare
 * 4-channel cube with no stats, cannot drive the flow layer's speed / seeding
 * normalisation, so loading it as a flow field is a programming error we fail
 * loudly on rather than silently producing a degenerate field.
 *
 * The cube is self-describing (SCFD): the frame (origin, voxel size, frame
 * kind) AND the velocity stats fold into the binary header, so every metadata
 * field reads straight off the decoded cube — no sidecar, no `boxMpcPerH`.
 * This is where the flow cube's `unit` becomes Mpc, for the app and the
 * flow workbench alike.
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
