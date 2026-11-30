/** The neighbours file is local only: a part the bench names but the bake no longer writes is
 * silently not drawn, and a chain rebaked about another origin leaves the neighbours out of place
 * (both files share EYE_FROM_CELL). Skipped in a checkout without the bakes, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { NEIGHBOUR_PARTS } from '../../../../../src/layers/retinalCells/neighbours/data/neighbourParts.constants';

const CELLS = join(process.cwd(), 'public/data/eye/cells');
const NEIGHBOURS = join(CELLS, 'ganglion-neighbours.json');
const CHAIN = join(CELLS, 'ganglion-chain.json');
const read = (path: string) => JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>;

const SKIPPED = '(skipped: public/data/eye/cells/ is not in this checkout)';

it.skipIf(!existsSync(NEIGHBOURS))(
  `names the parts ganglion-neighbours.json lists ${SKIPPED}`,
  () => {
    const parts = read(NEIGHBOURS).parts as { name: string }[];
    expect(NEIGHBOUR_PARTS.map((part) => part.node)).toEqual(parts.map((part) => part.name));
  },
);

it.skipIf(!existsSync(NEIGHBOURS) || !existsSync(CHAIN))(
  `shares the chain’s origin ${SKIPPED}`,
  () => {
    expect(read(NEIGHBOURS).originVolumeUm).toEqual(read(CHAIN).ganglionNucleusCentreVolumeUm);
  },
);
