/**
 * A picture with a marked disc is turned against its seed position angle.
 * Without one the catalog derives an angle from the row's index, so inserting
 * a seed row would silently turn the picture.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { curatedGalaxyDir } from '../../../tools/famous-curator/plugin/paths';
import { parseFamousSeed } from '../../../tools/parsers/famousSeed';
import { rawDataPath } from '../../../tools/utils/io/rawDataRegistry';

describe('famous disc orientation', () => {
  it('gives every galaxy with a marked disc its own position angle', () => {
    const entries = parseFamousSeed(readFileSync(rawDataPath('famous.seed'), 'utf8'));
    const turnedByRowIndex = entries.filter((e) => {
      const recipe = `${curatedGalaxyDir(process.cwd(), e.id)}/recipe.json`;
      const marked = existsSync(recipe) && JSON.parse(readFileSync(recipe, 'utf8')).disk;
      return marked && e.positionAngleDeg === undefined;
    });
    expect(turnedByRowIndex.map((e) => e.id)).toEqual([]);
  });
});
