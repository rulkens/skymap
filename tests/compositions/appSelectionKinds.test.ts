import { describe, expect, it } from 'vitest';
import { APP_COMPOSITION } from '../../src/compositions/app';
import { APP_SELECTION_KINDS } from '../../src/compositions/appSelectionKinds';
import { layerSelectionKinds } from '../../src/utils/layer/layerSelectionKinds';

describe('APP_SELECTION_KINDS', () => {
  it("is the app composition's kinds, in order", () => {
    expect(APP_SELECTION_KINDS).toEqual(layerSelectionKinds(APP_COMPOSITION.layers));
  });
});
