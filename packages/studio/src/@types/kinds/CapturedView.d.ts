import type { CameraPose } from '../../../../../src/@types/camera/pose/CameraPose';

/** The drawn camera, already re-expressed in the clip's pinned frame: what Use current view writes. */
export type CapturedView = { readonly pose: CameraPose; readonly fovYRad: number };
