import { dataUrl } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { EYE_ENVIRONMENT_DIR } from '../data/eyeAssetFiles.constants';

/** The meta and cube URLs of one baked environment, for `loadEyeEnvironment`. */
export function eyeEnvironmentUrls(id: string): { metaUrl: string; cubeUrl: string } {
  return {
    metaUrl: dataUrl(`${EYE_ENVIRONMENT_DIR}/${id}.json`),
    cubeUrl: dataUrl(`${EYE_ENVIRONMENT_DIR}/${id}.cube.f16`),
  };
}
