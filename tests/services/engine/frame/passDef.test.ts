import { describe, expect, expectTypeOf, it } from 'vitest';

import { passDef } from '../../../../src/services/engine/frame/passDef';

describe('passDef', () => {
  it('types `sampled` from the rows the pass declares', () => {
    const declaring = passDef({
      name: 'declaring',
      samples: ['declared'],
      enabled: () => true,
      drawRenderers: () => ({}),
      draw({ sampled }) {
        expectTypeOf(sampled.declared).toEqualTypeOf<GPUTextureView | null>();
        // @ts-expect-error a row the pass does not declare
        void sampled.other;
      },
      pickRenderers: () => ({}),
      // @ts-expect-error a pick samples no row
      drawPick({ sampled }) {
        void sampled;
      },
    });
    passDef({
      name: 'undeclaring',
      enabled: () => true,
      drawRenderers: () => ({}),
      draw({ sampled }) {
        // @ts-expect-error no `samples`, so no row
        void sampled.declared;
      },
    });
    expect(declaring.samples).toEqual(['declared']);
  });
});
