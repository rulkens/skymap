/**
 * eyeSelectionRow — the `eye` selection kind: the eye read exactly as a body under its own tag,
 * as `probeSphereSelectionRow` reads a sphere. Unpicked. Deep links keep `body-eye`, claimed here
 * so the `body` kind's claim stays disjoint.
 */

import { BODY_FOCUS_PREFIX } from '../../../services/url/bodyFocusId';
import { deriveBodyStates } from '../../../services/engine/frame/deriveBodyStates';
import { bodyRowAt } from '../../../utils/scene/bodyRowAt';
import { isSceneBodyId } from '../../../utils/scene/isSceneBodyId';
import { hitOrAbsent } from '../../../utils/selection/hitOrAbsent';
import { EYE_ROSTER } from '../globe/data/eyeRoster';
import type { SelectionKindRow } from '../../../@types/engine/layer/SelectionKindRow';
import type { SceneBodyId } from '../../../@types/scene/SceneBodyId';
import type { EyeRef } from './@types/EyeRef';

const isEyeId = (id: string): id is SceneBodyId => isSceneBodyId(id) && EYE_ROSTER.has(id);

export function eyeSelectionRow(): SelectionKindRow<EyeRef> {
  const decode = (id: string): EyeRef | null => {
    if (!id.startsWith(BODY_FOCUS_PREFIX)) return null;
    const eyeId = id.slice(BODY_FOCUS_PREFIX.length);
    return isEyeId(eyeId) ? { type: 'eye', id: eyeId } : null;
  };
  return {
    type: 'eye',
    pickSources: [],
    resolvePick: () => null,
    encodePick: () => null,
    extractRow: (ref, simDays) => {
      if (!EYE_ROSTER.has(ref.id)) return null;
      const row = bodyRowAt(ref.id, deriveBodyStates(simDays).get(ref.id)!.positionMpc);
      return { ...row, type: 'eye' };
    },
    focusId: {
      claims: (id) => decode(id) !== null,
      decode: (id) => hitOrAbsent(decode(id)),
      encode: (ref) => `${BODY_FOCUS_PREFIX}${ref.id}`,
    },
  };
}
