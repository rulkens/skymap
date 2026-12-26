import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import type { FlowSim } from '../@types/FlowSim';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import { buildCubeModelMatrix } from '../../../../utils/math/buildCubeModelMatrix';
import { clearFlowField } from './clearFlowField';
import { flowCubeKey } from './flowCubeKey';
import { flowFieldMetaFromCube } from './flowFieldMetaFromCube';

/**
 * Uploads `cube` as the velocity field (replacing any previous one): the voxels become an N³
 * `rgba16float` 3D texture, a straight copy of the cube's raw f16 words in C order
 * `[z][y][x][c]`. Places it in world space (cubes ship axis-aligned, identity rotation) and
 * arms the first seed. The integrator works in grid [0,1]^3 space, so no inverse model is kept:
 * a world-space ray sampler would need one, renormalised before its length is read as a distance.
 */
export function uploadFlowField(flow: FlowFieldRenderer, sim: FlowSim, cube: ScalarCube): void {
  const { device, resources } = flow;
  clearFlowField(flow);
  const meta = flowFieldMetaFromCube(cube);
  const { n } = meta;
  const { cube: texture } = resourcesFor(device, resources.cubes, flowCubeKey(cube, n), {
    n,
    channels: cube.channels,
  });
  // bytesPerRow = n voxels * 4 channels * 2 bytes (f16); rowsPerImage = n.
  device.queue.writeTexture({ texture }, cube.voxels, { bytesPerRow: n * 4 * 2, rowsPerImage: n }, [
    n,
    n,
    n,
  ]);
  resources.cubeModel.set(
    buildCubeModelMatrix({
      frameKind: meta.frameKind,
      rotation: [0, 0, 0, 1] as Vec4,
      origin: meta.origin,
      voxelSize: meta.voxelSizeMpc,
      dims: [n, n, n],
    }),
  );
  sim.reseed.arm();
}
