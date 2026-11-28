import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import { loadEyeEnvironment } from '../../../../src/layers/eye/globe/load/loadEyeEnvironment';
import { ANALYTIC_LIGHT, EYE_BENCH_ASSETS } from '../data/eyeBench.constants';

/** The environment a light choice names, from the bench's raw files; null for the analytic windows. */
export function loadBenchEnvironment(choice: string): Promise<EyeEnvironment | null> {
  if (choice === ANALYTIC_LIGHT) return Promise.resolve(null);
  const base = `${EYE_BENCH_ASSETS.environments}/${choice}`;
  return loadEyeEnvironment(`${base}.json`, `${base}.cube.f16`);
}
