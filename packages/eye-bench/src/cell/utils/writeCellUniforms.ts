import type { EyeEnvironment } from '../../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import { ENVIRONMENT_MEAN_RADIANCE } from '../../../../../src/layers/eye/globe/data/environmentMeanRadiance.constant';
import { environmentIrradianceTerms } from '../../../../../src/layers/eye/globe/utils/environmentIrradianceTerms';
import {
  CAMERA_POS_OFFSET_FLOATS,
  CLIP_PLANE_OFFSET_FLOATS,
  ENV_IRRADIANCE_OFFSET_FLOATS,
  ENV_LIGHT_OFFSET_FLOATS,
  VIEW_PROJ_OFFSET_FLOATS,
} from '../../../../../src/layers/eye/globe/data/uniforms/eyeUniformsLayout.constants';
import type { CellDrawFlags } from '../../../@types/cell/CellDrawFlags';

/** Fills the eye's uniform struct for one cell draw: the view, the cut, and the light exactly as
 * the eye renderer's `setLight` writes it, so the cell sits in the eye's world. */
export function writeCellUniforms(
  out: Float32Array,
  view: Omit<EyeView, 'pupilRadiusMm'>,
  environment: EyeEnvironment | null,
  rotationRad: number,
  clipPlane: CellDrawFlags['clipPlane'],
): void {
  out.set(view.viewProj, VIEW_PROJ_OFFSET_FLOATS);
  out.set(view.cameraPosMm, CAMERA_POS_OFFSET_FLOATS);
  const exposure = environment === null ? 0 : environment.exposureScale * ENVIRONMENT_MEAN_RADIANCE;
  out.set(
    [Math.cos(rotationRad), Math.sin(rotationRad), exposure, environment === null ? 0 : 1],
    ENV_LIGHT_OFFSET_FLOATS,
  );
  if (environment !== null) {
    out.set(
      environmentIrradianceTerms(environment.shRadiance, exposure),
      ENV_IRRADIANCE_OFFSET_FLOATS,
    );
  }
  out.set(clipPlane, CLIP_PLANE_OFFSET_FLOATS);
}
