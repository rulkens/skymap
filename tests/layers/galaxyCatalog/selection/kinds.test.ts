import { describe, expect, it } from 'vitest';
import { galaxyCatalogSelectionKinds } from '../../../../src/layers/galaxyCatalog/selection/kinds';
import { arrivalFraming } from '../../../../src/services/engine/camera/framing/arrivalFraming';
import { placedGalaxyRow } from '../../../../src/layers/galaxyCatalog/selection/utils/placedGalaxyRow';
import { makeGalaxyRow } from '../../../fixtures/makeGalaxyRow';

describe('galaxyCatalog selection kind', () => {
  it('a famous galaxy may carry a label, a survey galaxy may not', () => {
    const [kind] = galaxyCatalogSelectionKinds;
    expect(kind!.mayHaveLabel({ type: 'galaxyCatalog', source: 'famousGalaxy', index: 0 })).toBe(
      true,
    );
    expect(kind!.mayHaveLabel({ type: 'galaxyCatalog', source: 'sdss', index: 0 })).toBe(false);
  });

  it('arrives and rings by the drawn radius: a famous galaxy four times closer than a survey one', () => {
    const focus = galaxyCatalogSelectionKinds[0]!.focus!;
    const framing = (source: 'sdss' | 'famousGalaxy', diameterKpc: number) => {
      const row = placedGalaxyRow(makeGalaxyRow({ source, diameterKpc }));
      return {
        ...arrivalFraming(row, focus, Math.PI / 3),
        ring: focus.ring!.radii * row.radiusMpc,
      };
    };
    // Survey: 8 diameters away, ringed at 2; the floor is 37.5 kpc.
    expect(framing('sdss', 40).distance).toBeCloseTo(0.32, 9);
    expect(framing('sdss', 10).distance).toBeCloseTo(0.08, 9);
    expect(framing('sdss', 40).ring).toBeCloseTo(0.08, 9);
    // Famous: 2 diameters away, ringed at half of one.
    expect(framing('famousGalaxy', 40).distance).toBeCloseTo(0.08, 9);
    expect(framing('famousGalaxy', 2).distance).toBeCloseTo(0.0375, 9);
    expect(framing('famousGalaxy', 40).ring).toBeCloseTo(0.02, 9);
  });
});
