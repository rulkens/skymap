import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import { eyeEnvironmentUrls } from '../../../../src/layers/eye/globe/load/eyeEnvironmentUrls';
import { loadEyeEnvironment } from '../../../../src/layers/eye/globe/load/loadEyeEnvironment';
import { ANALYTIC_LIGHT } from '../data/eyeBench.constants';

/** The environment a light choice names, from the published files; null for the analytic windows. */
export function loadBenchEnvironment(choice: string): Promise<EyeEnvironment | null> {
  if (choice === ANALYTIC_LIGHT) return Promise.resolve(null);
  const { metaUrl, cubeUrl } = eyeEnvironmentUrls(choice);
  return loadEyeEnvironment(metaUrl, cubeUrl);
}
