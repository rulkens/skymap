import type { HorizonShellScratch } from '../@types/HorizonShellScratch';
import { HORIZON_SHELL_UNIFORMS } from '../data/horizonShellUniforms';

export function createHorizonShellScratch(): HorizonShellScratch {
  return {
    f32: new Float32Array(HORIZON_SHELL_UNIFORMS.size / 4),
    posGpc: [0, 0, 0],
    fwd: [0, 0, 0],
    rayAxis: [0, 0, 0],
    upRef: [0, 0, 0],
    basis: { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] },
  };
}
