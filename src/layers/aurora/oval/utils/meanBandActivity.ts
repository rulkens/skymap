/** meanBandActivity — how disturbed the forecast says the northern oval is on the whole, 0..1:
 *  its sectors' activity weighted by how brightly each is lit. 0 when nothing is lit. The band
 *  preview shows the stage this picks; the march itself picks per sector. */

import type { OvalBandTable } from '../@types/OvalBandTable';
import { OVAL_BAND_SECTORS } from '../data/ovalGrid.constants';

export function meanBandActivity({ table }: OvalBandTable): number {
  let lit = 0;
  let disturbed = 0;
  for (let sector = 0; sector < OVAL_BAND_SECTORS; sector += 1) {
    lit += table[sector * 4 + 2]!;
    disturbed += table[sector * 4 + 2]! * table[sector * 4 + 3]!;
  }
  return lit > 0 ? disturbed / lit : 0;
}
