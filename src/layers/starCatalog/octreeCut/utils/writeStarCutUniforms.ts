import type { OctreeCutInputs } from '../@types/OctreeCutInputs';
import type { StarSurveyEntry } from '../../survey/@types/StarSurveyEntry';
import type { OctreeCutSourceInput } from '../../../../@types/octree/OctreeCutSourceInput';
import type { StarCutGpu } from '../@types/StarCutGpu';
import {
  CUT_UNIFORM_BYTES,
  writeOctreeCutUniforms,
} from '../../../../services/gpu/octree/octreeCutLayout';

const uniformScratch = new ArrayBuffer(CUT_UNIFORM_BYTES);

/** One cut's uniforms for this frame; a cut that does not dispatch still takes the eye. */
export function writeStarCutUniforms(
  device: GPUDevice,
  { octree, slots }: StarSurveyEntry,
  { uniforms }: StarCutGpu,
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
  device.queue.writeBuffer(uniforms, 0, uniformScratch);
}
