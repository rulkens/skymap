import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import type { LabelsPassRow } from '../../../../@types/engine/frame/LabelsPassRow';
import { drawLabelPicks } from '../../../gpu/renderers/labels/render/draw/drawLabelPicks';
import { drawLabels } from '../../../gpu/renderers/labels/render/draw/drawLabels';
import { passDef } from '../passDef';
import { overlaySceneOcclusion } from '../overlaySceneOcclusion';
import { shownLabelRecords } from '../../labels/shownLabelRecords';
import { recordPickQuads } from '../../../../utils/labels/recordPickQuads';
import { hasClickableRecord } from '../../../../utils/labels/hasClickableRecord';

/**
 * draws one label director's records (`shownLabelRecords`), which
 * `runLabelDirector` uploads earlier in `runFrame`, so `enabled` reads this frame's demand.
 * A swap-target layer, not an hdr one (`passes/index.ts` says why): the text writes straight
 * into the tone-mapped swap chain, premultiplied OVER, as UI overlay rather than emissive
 * content.
 */
export function labelsPass(row: LabelsPassRow): ContentPass {
  return passDef({
    name: row.name,
    pickTarget: row.pickTarget,

    drawRenderers: (state) => ({ labels: state.gpu[row.renderer] }),

    pickRenderers: (state) => ({ picks: state.gpu[row.pickRenderer] }),

    // Written by the dome's `occlusion-mask` resample; mono lists none and reads null.
    samples: ['dome-occlusion'],

    enabled({ state }) {
      return state.gpu[row.renderer] !== null && shownLabelRecords(state, row.slab) !== null;
    },

    // Pick gate — NARROWER than `enabled`: a frame whose records carry no pick word (the
    // constellation names) must not allocate a pick target for a draw that stamps nothing.
    pickEnabled({ state }) {
      if (state.gpu[row.renderer] === null) return false;
      const shown = shownLabelRecords(state, row.slab);
      return shown !== null && hasClickableRecord(shown.records, shown.frame);
    },

    draw({ pass, view, sampledDepth, ctx, state, renderers: { labels }, sampled }) {
      const shown = shownLabelRecords(state, row.slab);
      if (shown === null) return;
      // The joint the renderer binds: the coverage alpha AND the sampled depth the captions
      // clip their glyphs against.
      drawLabels(
        pass,
        labels,
        shown.records,
        shown.view,
        overlaySceneOcclusion(ctx, sampled['dome-occlusion'], sampledDepth),
      );
    },

    // Grace-padded ink boxes stamped with the SAME packed id the subject's own geometry pick
    // writes, so a label click and a subject click resolve to one selection. Scene occlusion
    // is deliberately NOT reproduced: an occluded label stays clickable, the safe direction.
    drawPick({ pass, view, state, renderers: { picks } }) {
      const shown = shownLabelRecords(state, row.slab);
      if (shown === null) return;
      drawLabelPicks(
        pass,
        picks,
        recordPickQuads(shown.records, shown.frame, shown.view.projection.pxScale),
        view.window,
      );
    },
  });
}
