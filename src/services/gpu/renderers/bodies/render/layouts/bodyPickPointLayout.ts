import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';

/** Shared by the scene-star and glint pipelines, so one bind group binds to either. */
export const BODY_PICK_POINT_LAYOUT = bindGroupLayoutOf(STAR_POINT_PICK, 0);
