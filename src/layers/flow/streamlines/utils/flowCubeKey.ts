import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';

/** The cube's shape as a `cubes` key: texture size and channel count, which `parseFlowCubeKey` reads back. */
export function flowCubeKey(cube: ScalarCube, n: number): string {
  return `${n}:${cube.channels}`;
}
