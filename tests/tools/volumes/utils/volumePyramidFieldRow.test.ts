import { describe, expect, it } from 'vitest';
import { VOLUME_PYRAMID_FIELDS } from '../../../../tools/volumes/data/volumePyramidFields';
import { volumePyramidFieldRow } from '../../../../tools/volumes/utils/volumePyramidFieldRow';

describe('volumePyramidFieldRow', () => {
  it('returns the row of a key the table holds', () => {
    const [key] = Object.keys(VOLUME_PYRAMID_FIELDS);
    expect(volumePyramidFieldRow('buildVolumePyramid', key)).toBe(VOLUME_PYRAMID_FIELDS[key!]);
  });

  it('refuses a missing, unknown or inherited key with the usage line listing the table keys', () => {
    const keys = Object.keys(VOLUME_PYRAMID_FIELDS).join('|');
    for (const bad of [undefined, 'nope', 'toString']) {
      expect(() => volumePyramidFieldRow('buildVolumeBricks', bad)).toThrow(
        `usage: tsx tools/volumes/buildVolumeBricks.ts ${keys}`,
      );
    }
  });
});
