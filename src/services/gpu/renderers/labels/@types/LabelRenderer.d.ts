import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { LabelDef } from './LabelDef';

/**
 * One label director's records, drawn as MSDF glyphs and their leaders. It takes the records
 * through `uploadLabelRecords` and draws them with `drawLabels`.
 */
export type LabelRenderer = Renderer<LabelDef>;
