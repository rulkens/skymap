import type { LabelRecords } from '../../../../../@types/rendering/LabelRecords';
import { LABEL_RECORD, LABEL_RECORD_WORDS } from '../../../../../data/labels/labelRecordLayout';

/** Glyph instances the records span: records are packed in glyph order, so the last one ends the run. */
export function labelGlyphCountOf(records: LabelRecords): number {
  if (records.count === 0) return 0;
  const last = (records.count - 1) * LABEL_RECORD_WORDS;
  return records.u32[last + LABEL_RECORD.glyphs]! + records.u32[last + LABEL_RECORD.glyphCount]!;
}
