/**
 * A picture with a marked disc is placed by its seed orientation: turned against
 * the position angle (without one the catalog derives an angle from the row
 * index), and, when deprojected, tilted by the seed's axis ratio.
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

  it('tilts every deprojected picture by the ratio it was stretched with', () => {
    const entries = parseFamousSeed(readFileSync(rawDataPath('famous.seed'), 'utf8'));
    const mismatched = entries.filter((e) => {
      const recipe = `${curatedGalaxyDir(process.cwd(), e.id)}/recipe.json`;
      const disk = existsSync(recipe) ? JSON.parse(readFileSync(recipe, 'utf8')).disk : undefined;
      if (!disk?.deproject || disk.axisRatio === undefined) return false;
      return Math.abs(disk.axisRatio - (e.axisRatio ?? 0)) > 5e-4;
    });
    expect(mismatched.map((e) => e.id)).toEqual([]);
  });
});
