import type { HorizonShellScratch } from '../@types/HorizonShellScratch';
import { HORIZON_SHELL_UNIFORM_BYTES } from '../data/horizonShellUniformBytes';

export function createHorizonShellScratch(): HorizonShellScratch {
  return {
    f32: new Float32Array(HORIZON_SHELL_UNIFORM_BYTES / 4),
    fwd: [0, 0, 0],
    rayAxis: [0, 0, 0],
    upRef: [0, 0, 0],
    basis: { rolledUp: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] },
  };
}
