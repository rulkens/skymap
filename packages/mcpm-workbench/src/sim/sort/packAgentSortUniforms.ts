import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { AGENT_SORT_BRICK } from './agentSortBrick.constant';

/** agentSort/io.wesl's AgentSortUniforms, byte for byte (agentSortUniforms.parity.test.ts). */
export function packAgentSortUniforms(
  bricksPerAxis: Vec3,
  nData: number,
  nRun: number,
): ArrayBuffer {
  const bytes = new ArrayBuffer(32);
  new Uint32Array(bytes).set([...bricksPerAxis, nData, ...AGENT_SORT_BRICK, nRun]);
  return bytes;
}
