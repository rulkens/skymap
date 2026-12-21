import type { OctreeCutInputs } from '../@types/OctreeCutInputs';
import type { OctreeCutSource } from '../@types/OctreeCutSource';
import type { OctreeCutSourceInput } from '../../../../@types/octree/OctreeCutSourceInput';
import type { OctreeCutState } from '../@types/OctreeCutState';
import {
  CUT_UNIFORM_BYTES,
  writeOctreeCutUniforms,
} from '../../../../services/gpu/octree/octreeCutLayout';

const uniformScratch = new ArrayBuffer(CUT_UNIFORM_BYTES);

/** One cut's uniforms for this frame; a cut that does not dispatch still takes the eye. */
export function writeStarCutUniforms(
  device: GPUDevice,
  { octree, slots }: OctreeCutSource,
  state: OctreeCutState,
  inputs: OctreeCutInputs,
  row: OctreeCutSourceInput,
  fadeStep: number,
  planes: Float32Array,
): void {
  const { cut } = inputs;
  writeOctreeCutUniforms(uniformScratch, octree, { slots }, cut.originMpc, {
    refineThreshold: cut.refineThreshold,
    fadeStep,
    drawBudget: row.drawBudget,
    worldSpread: cut.worldSpread,
    leafMarginRad: cut.leafMarginRad,
    opacity: row.opacity,
    planes,
  });
  device.queue.writeBuffer(state.uniforms, 0, uniformScratch);
}
