import { BODY_FOCUS } from '../../../data/selection/bodyFocus';
import type { SelectionKindFacts } from '../../../@types/engine/layer/SelectionKindFacts';
import type { EyeRef } from './@types/EyeRef';
import type { EyeSelectionRow } from './@types/EyeSelectionRow';
import type { EyeTarget } from './@types/EyeTarget';

export const eyeSelectionKinds: readonly SelectionKindFacts<EyeRef, EyeSelectionRow, EyeTarget>[] =
  [
    {
      type: 'eye',
      focus: BODY_FOCUS,
      mayHaveLabel: () => false,
      toFocusable: ({ driver: _driver, ...info }) => ({
        ...info,
        ref: { type: 'eye', id: info.id },
      }),
      displayName: (target) => target.label,
    },
  ];
