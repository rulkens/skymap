import { describe, expect, it } from 'vitest';
import { galaxyCatalogSelectionKinds } from '../../../../src/layers/galaxyCatalog/selection/kinds';
import { arrivalFraming } from '../../../../src/services/engine/camera/framing/arrivalFraming';
import { makeGalaxyRow } from '../../../fixtures/makeGalaxyRow';

describe('galaxyCatalog selection kind', () => {
  it('a famous galaxy may carry a label, a survey galaxy may not', () => {
    const [kind] = galaxyCatalogSelectionKinds;
    expect(kind!.mayHaveLabel({ type: 'galaxyCatalog', source: 'famousGalaxy', index: 0 })).toBe(
      true,
    );
    expect(kind!.mayHaveLabel({ type: 'galaxyCatalog', source: 'sdss', index: 0 })).toBe(false);
  });

  it('a famous galaxy is framed four times closer than a survey galaxy, floor included', () => {
    const focus = galaxyCatalogSelectionKinds[0]!.focus!;
    const framing = (source: 'sdss' | 'famousGalaxy', diameterKpc: number) =>
      arrivalFraming(makeGalaxyRow({ source, diameterKpc }), focus, Math.PI / 3);
    // Survey: 8 diameters, never under 150 kpc.
    expect(framing('sdss', 40).distance).toBeCloseTo(0.32, 9);
    expect(framing('sdss', 2).distance).toBeCloseTo(0.15, 9);
    // Famous: 2 diameters, never under 37.5 kpc; a fly-past swings in by the same factor.
    expect(framing('famousGalaxy', 40).distance).toBeCloseTo(0.08, 9);
    expect(framing('famousGalaxy', 2).distance).toBeCloseTo(0.0375, 9);
    expect(framing('famousGalaxy', 40).radius).toBeCloseTo(framing('sdss', 40).radius / 4, 9);
  });
});
