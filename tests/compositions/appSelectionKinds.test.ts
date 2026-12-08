import { describe, expect, it } from 'vitest';
import { APP_COMPOSITION } from '../../src/compositions/app';
import { APP_SELECTION_KINDS } from '../support/installAppSelectionKinds';
import { detailCardTable } from '../../src/components/InfoCard/detailCardTable';
import { layerSelectionKinds } from '../../src/utils/layer/layerSelectionKinds';

describe('APP_SELECTION_KINDS', () => {
  it("is the app composition's kinds, in order", () => {
    expect(APP_SELECTION_KINDS).toEqual(layerSelectionKinds(APP_COMPOSITION.layers));
  });

  it('every app Layer kind has a detail card', () => {
    expect(() => detailCardTable(APP_COMPOSITION.layers)).not.toThrow();
  });
});
