import type { SceneBodyId } from '../../../../../src/@types/scene/SceneBodyId';

/** The bench's one body, the app's eye mesh body: its fixed frame has the origin at the eye
 * centre (`EYE_CENTRE_MM`) and the renderer's eye-frame axes. */
export const EYE_BODY_ID = 'eye' as SceneBodyId;
