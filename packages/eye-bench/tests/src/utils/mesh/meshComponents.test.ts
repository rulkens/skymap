/** The union joins whole trees: a later triangle that bridges two pieces already built must merge
 * them, or a mitochondrion split in the file's vertex order would take two tones. */
import { expect, it } from 'vitest';
import { meshComponents } from '../../../../src/utils/mesh/meshComponents';

it('merges pieces a later triangle bridges, numbered by first vertex', () => {
  // Pieces {0,1,2} and {3,4,5} form first, then the triangle 2-5-6 joins both; 7-8-9 stays apart.
  const indices = Uint32Array.from([3, 4, 5, 0, 1, 2, 2, 5, 6, 7, 8, 9]);
  const { count, ofVertex } = meshComponents(indices, 10);
  expect(count).toBe(2);
  expect(Array.from(ofVertex)).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 1, 1]);
});
