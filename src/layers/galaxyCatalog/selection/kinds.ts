import { buildGalaxyInfo } from '../records/present/buildGalaxyInfo';
import type { SelectionKindFacts } from '../../../@types/engine/layer/SelectionKindFacts';
import type { GalaxyCatalogRef } from './@types/GalaxyCatalogRef';
import type { GalaxyCatalogSelectionRow } from './@types/GalaxyCatalogSelectionRow';
import type { GalaxyCatalogTarget } from './@types/GalaxyCatalogTarget';

export const galaxyCatalogSelectionKinds: readonly SelectionKindFacts<
  GalaxyCatalogRef,
  GalaxyCatalogSelectionRow,
  GalaxyCatalogTarget
>[] = [
  {
    type: 'galaxyCatalog',
    focus: {
      // In drawn radii: 8 diameters away at 60° for a survey galaxy, 2 for a famous one.
      arrivalSize: 1 / (4 * Math.tan(Math.PI / 6)),
      // A dwarf never fills the view so far that its surroundings vanish.
      minDistanceMpc: 0.15 / 4,
      flyInto: false,
      // On screen the ring's radius is 3 drawn radii: 6 diameters (survey), 1.5 (famous).
      ring: { radii: 1, slab: 'cosmo' },
    },
    // Only famous galaxies carry captions; a survey galaxy is InfoCard text only.
    mayHaveLabel: (ref) => ref.source === 'famousGalaxy',
    toFocusable: (row) => ({
      ...buildGalaxyInfo(row),
      ref: { type: 'galaxyCatalog', source: row.source, index: row.index },
    }),
    // Already the card's name ladder, famous name first.
    displayName: (target) => target.displayName,
  },
];
