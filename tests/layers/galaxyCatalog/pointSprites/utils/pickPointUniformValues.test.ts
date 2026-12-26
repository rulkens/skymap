import { fake } from '../../../../helpers/fake';
/** The pick values differ from the visual pass's in exactly two fields: no selection, and a padded point size. */

import { describe, expect, it } from 'vitest';
import { pickPointUniformValues } from '../../../../../src/layers/galaxyCatalog/pointSprites/utils/pickPointUniformValues';
import { SELECTION_NONE_SENTINEL } from '../../../../../src/data/selectionEncoding';
import { PICK_PADDING_PX } from '../../../../../src/layers/galaxyCatalog/pointSprites/data/pickPaddingPx';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';

const STATE = fake<PassState>({
  settings: {
    galaxyCatalogs: {
      sizePx: 5.5,
      brightness: 0.75,
      provenance: { orientation: { highlight: true, filter: 'measured' }, size: {} },
      depthFade: true,
      sbScale: 3,
      sbMax: 9,
      falloffStrength: 0.4,
    },
    bias: { mode: 1, absMagLimit: -20 },
  },
});

describe('pickPointUniformValues', () => {
  it('packs no selection and the padded size, and copies the rest from camera and settings', () => {
    const view = fake<SlabView>({ camPos: [1, 2, 3] });
    const values = pickPointUniformValues(view, { drawPxPerRad: 640 } as FrameView, STATE);
    expect(values.selectedPacked).toBe(SELECTION_NONE_SENTINEL);
    expect(values.pointSizePx).toBe(5.5 + PICK_PADDING_PX);
    expect(values.camPosWorld).toEqual([1, 2, 3]);
    expect(values.pxPerRad).toBe(640);
    expect(values.brightness).toBe(0.75);
    expect(values.biasMode).toBe(1);
    expect(values.depthFadeEnabled).toBe(true);
  });
});
