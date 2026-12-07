import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldView } from '../../@types/FieldView';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

import { FACE_FORWARD, FACE_UP } from '../../../../../data/rendering/cubeFaceBases';
import { cross3 } from '../../../../../../packages/shared/src/utils/math/cross3';

/**
 * cubeFaceView — the 90° square view whose render, stored as layer `face`, is
 * what a `texture_cube` lookup returns for the same ray: NDC (x, y) maps to
 * the cube's (sc, tc) = (x, -y). `FACE_UP` is the convention's image-down
 * axis, hence the flip. The basis is mirrored (right × up = +fwd), which is
 * safe only while no field pipeline culls.
 */
export function cubeFaceView(face: CubeFace, eye: Readonly<Vec3>): FieldView {
  const fwd = FACE_FORWARD[face]!;
  const down = FACE_UP[face]!;
  return {
    eye: [eye[0], eye[1], eye[2]],
    right: cross3(fwd, down),
    up: [-down[0], -down[1], -down[2]],
    fwd: [fwd[0], fwd[1], fwd[2]],
    frustum: { tanLeft: -1, tanRight: 1, tanDown: -1, tanUp: 1 },
  };
}
