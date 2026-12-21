/**
 * Public handle returned by `createLabelRenderer`: one label director's records, drawn as
 * MSDF glyphs and their leaders.
 */

import type { OverlaySceneOcclusion } from './OverlaySceneOcclusion';
import type { LegacyRenderer } from './LegacyRenderer';
import type { LabelRecords } from './LabelRecords';
import type { LabelRecordView } from './LabelRecordView';

export type LabelRenderer = LegacyRenderer & {
  /** Upload a director's records: the dirty word range (all of it for records not seen
   *  before), and the glyphs after a re-encode. The caller then clears the dirty range. */
  set(records: LabelRecords): void;
  /**
   * Draw the last `set` upload (leaders, then glyphs) inside a render pass whose target
   * format matches `targetFormat`. `scene` fills group(1) so fragments fade behind the
   * foreground bodies, through the pipeline pair of its kind (lib/sceneDepth.wesl or
   * lib/occlusionMask.wesl); without it the draw is plain.
   */
  draw(pass: GPURenderPassEncoder, view: LabelRecordView, scene?: OverlaySceneOcclusion): void;
  /** The occlusion variants' facets (`pipelineSpecs` is the plain pair): the row declares the one its view draws through. */
  readonly occlude: LegacyRenderer;
  readonly mask: LegacyRenderer;
  /** Release all GPU resources. */
  destroy(): void;
};
