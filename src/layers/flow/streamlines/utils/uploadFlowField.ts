import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import type { FlowSim } from '../@types/FlowSim';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { buildCubeModelMatrix } from '../../../../utils/math/buildCubeModelMatrix';
import { flowFieldFromCube } from '../render/flowFieldFromCube';
import { FLOW_COMPUTE_LAYOUT } from '../render/layouts/flowComputeLayout';
import { clearFlowField } from './clearFlowField';

/**
 * Uploads `cube` as the velocity field (replacing any previous one), places it in world space
 * (cubes ship axis-aligned, identity rotation), builds the compute bind group over its view and
 * arms the first seed. The integrator works in grid [0,1]^3 space, so no inverse model is kept:
 * a world-space ray sampler would need one, renormalised before its length is read as a distance.
 */
export function uploadFlowField(flow: FlowFieldRenderer, sim: FlowSim, cube: ScalarCube): void {
  const { device, resources } = flow;
  clearFlowField(flow);
  const field = flowFieldFromCube(device, cube);
  const { meta } = field;
  const modelMatrix = buildCubeModelMatrix({
    frameKind: meta.frameKind,
    rotation: [0, 0, 0, 1] as Vec4,
    origin: meta.origin,
    voxelSize: meta.voxelSizeMpc,
    dims: [meta.n, meta.n, meta.n],
  });
  const computeGroup = device.createBindGroup({
    label: 'flow-compute-bg',
    layout: bindGroupLayout(device, FLOW_COMPUTE_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: resources.part } },
      { binding: 1, resource: field.textureView },
      { binding: 2, resource: field.sampler },
      { binding: 3, resource: { buffer: resources.integratorUniforms } },
      { binding: 4, resource: { buffer: resources.trail } },
      { binding: 5, resource: { buffer: resources.acc } },
    ],
  });
  resources.field.set('field', { field, modelMatrix, computeGroup });
  sim.reseed.arm();
}
