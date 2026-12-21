import type { LabelRecords } from '../../../../../@types/rendering/LabelRecords';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { LABEL_RECORD_WORDS } from '../../../../../data/labels/labelRecordLayout';
import type { LabelRenderer } from '../@types/LabelRenderer';
import { LABEL_GLYPH_VERTEX_LAYOUT } from '../render/layouts/labelGlyphVertexLayout';
import { labelGlyphCountOf } from './labelGlyphCountOf';

/**
 * Upload the records' dirty word range (all of it for records this renderer has not seen), and
 * every glyph after a re-encode. The caller clears the dirty range.
 */
export function uploadLabelRecords(labels: LabelRenderer, records: LabelRecords): void {
  const { device, resources } = labels;
  const last = records.uploadedGeneration.get(resources.records);
  const fresh = last === undefined;
  const glyphCount = labelGlyphCountOf(records);
  if ((fresh || records.generation !== last) && glyphCount > 0) {
    writeVertices(
      device,
      resources.glyphs,
      LABEL_GLYPH_VERTEX_LAYOUT[1],
      records.glyphs,
      glyphCount,
    );
  }
  records.uploadedGeneration.set(resources.records, records.generation);
  const from = fresh ? 0 : records.dirtyFrom;
  const to = fresh ? records.count : Math.min(records.dirtyTo, records.count);
  if (to > from) {
    device.queue.writeBuffer(
      resources.records,
      from * LABEL_RECORD_WORDS * 4,
      records.f32,
      from * LABEL_RECORD_WORDS,
      (to - from) * LABEL_RECORD_WORDS,
    );
  }
}
