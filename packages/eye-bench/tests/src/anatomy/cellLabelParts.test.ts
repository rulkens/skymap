/** Every part the label table names is a part of its cell file: a renamed part would otherwise
 * drop its labels without a word. */
import { expect, it } from 'vitest';
import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import { CELL_LABEL_PARTS } from '../../../src/anatomy/data/cellLabelParts.constant';
import { CELL_ASSETS } from '../../../src/cell/data/cellAssets.constant';

it.each(Object.keys(CELL_LABEL_PARTS) as CellAssetId[])('names %s parts only', (asset) => {
  const ids = CELL_ASSETS[asset].parts.map((part) => part.id);
  for (const partId of Object.values(CELL_LABEL_PARTS[asset])) expect(ids).toContain(partId);
});
