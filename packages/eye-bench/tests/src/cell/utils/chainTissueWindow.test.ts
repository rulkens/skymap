/** The window must open where the cells are drawn: placed by another map than the cells' own, it
 * opens empty tissue beside them. */
import { expect, it } from 'vitest';
import { EYE_FROM_CELL } from '../../../../src/cell/data/eyeFromCell.constant';
import { chainTissueWindow } from '../../../../src/cell/utils/chainTissueWindow';

it('places the path by the chain’s own map, the nucleus at its translation', () => {
  const window = chainTissueWindow(0.2);
  expect(window.pathMm[1]).toEqual(EYE_FROM_CELL.map((row) => row[3]));
  expect(window.glass).toBe(0.2);
});
