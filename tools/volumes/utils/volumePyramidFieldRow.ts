import type { VolumePyramidFieldRow } from '../../@types/volumes/VolumePyramidFieldRow';
import { VOLUME_PYRAMID_FIELDS } from '../data/volumePyramidFields';

/** The row for a builder's CLI argument; an unknown one throws the usage line, built from the table's own keys. */
export function volumePyramidFieldRow(
  script: string,
  field: string | undefined,
): VolumePyramidFieldRow {
  const row =
    field !== undefined && Object.hasOwn(VOLUME_PYRAMID_FIELDS, field)
      ? VOLUME_PYRAMID_FIELDS[field]
      : undefined;
  if (!row) {
    throw new Error(
      `usage: tsx tools/volumes/${script}.ts ${Object.keys(VOLUME_PYRAMID_FIELDS).join('|')}`,
    );
  }
  return row;
}
