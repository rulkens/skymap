/**
 * createAnatomyLabels — the bench's host for the app's own MSDF label renderer
 * (`createLabelRenderer`), plus the leaders it lacks. The renderer draws records the engine's
 * director makes; here each part's record is written by hand: its glyphs laid out once, its
 * position each frame. The record's position is the TEXT's, in a frame where the view vector is
 * the pixel's own (identity rotation, camera at the origin), because the renderer only leads a
 * label straight up from its subject; `D` below puts the record at the depth that makes the
 * style's text height come out at LABEL_TEXT_CSS_PX. The leaders and dots are the leader renderer's.
 */
import { ATLAS_FONT_SIZE, FONT_IDS } from '../../../../../src/data/fonts';
import { LABEL_EM_PX_RETUNE } from '../../../../../src/data/labels/labelSizingDefaults';
import {
  LABEL_RECORD as W,
  LABEL_RECORD_WORDS,
} from '../../../../../src/data/labels/labelRecordLayout';
import { LABEL_STYLES } from '../../../../../src/data/labels/labelStyles';
import { createLabelRenderer } from '../../../../../src/services/gpu/renderers/labels/labelRenderer';
import { textLayoutOf } from '../../../../../src/services/gpu/labelLayout/textLayoutOf';
import { writeGlyphInstances } from '../../../../../src/services/gpu/labelLayout/writeGlyphInstances';
import { createLabelRecords } from '../../../../../src/utils/labels/createLabelRecords';
import { markRecordsDirty } from '../../../../../src/utils/labels/markRecordsDirty';
import { writeLabelRecord } from '../../../../../src/utils/labels/writeLabelRecord';
import type { LoadedFontAtlases } from '../../../../../src/@types/rendering/LoadedFontAtlases';
import type { OutputProjection } from '../../../../../src/@types/rendering/OutputProjection';
import type { GpuContext } from '../../../../shared/src/@types/rendering/GpuContext';
import type { AnatomyFrame } from '../../../@types/anatomy/AnatomyFrame';
import type { AnatomyLabels } from '../../../@types/anatomy/AnatomyLabels';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { LabelState } from '../../../@types/anatomy/LabelState';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import { BENCH_FOV_Y_DEG, EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { EYE_PARTS } from '../data/eyeParts.constant';
import {
  LABEL_COLOR,
  LABEL_EASE_MS,
  LABEL_FADE_MS,
  LABEL_PAD_CSS_PX,
  LABEL_TEXT_CSS_PX,
  LEADER_DOT_RADIUS_CSS_PX,
  LEADER_TEXT_GAP_CSS_PX,
  LEADER_WIDTH_CSS_PX,
  SILHOUETTE_RADIUS_MM,
} from '../data/anatomy.constants';
import { apparentThroughCornea } from '../utils/apparentThroughCornea';
import { cutFaceOutlinePx } from '../utils/cutFaceOutlinePx';
import { facingAlpha } from '../utils/facingAlpha';
import { isPartShown } from '../utils/isPartShown';
import { labelOpeningsOf } from '../utils/labelOpeningsOf';
import { labelsToSnap } from '../utils/labelsToSnap';
import { layoutLabels } from '../utils/layoutLabels';
import { leaderStartPx } from '../utils/leaderStartPx';
import { projectToPx } from '../utils/projectToPx';
import { sightShellRadii } from '../../utils/pick/sightShellRadii';
import { createLeaderRenderer } from './createLeaderRenderer';

const STYLE = 'galaxyGroup';
const NO_CUT = [0, 0, 0, 0] as const;
const DEG = Math.PI / 180;

export function createAnatomyLabels(
  ctx: GpuContext,
  atlases: LoadedFontAtlases,
  frame: AnatomyFrame,
  targetFormat: GPUTextureFormat,
): AnatomyLabels {
  const parts = EYE_PARTS;
  const row = LABEL_STYLES[STYLE];
  const records = createLabelRecords(parts.length, parts.length * 40, atlases.metricsByFont);
  const widthsAtlasPx: number[] = [];
  const inkLeftAtlasPx: number[] = [];
  let glyph = 0;
  parts.forEach((part, i) => {
    const { quads, bbox } = textLayoutOf(records.metricsByFont, {
      text: part.name,
      font: row.font,
      alignX: 'left',
      alignY: 'center',
    });
    writeGlyphInstances(quads, i, FONT_IDS.indexOf(row.font), records, glyph);
    writeLabelRecord(
      records,
      i,
      { text: part.name, position: [0, 0, 0], color: LABEL_COLOR },
      STYLE,
      glyph,
      quads.length,
    );
    inkLeftAtlasPx.push(bbox?.minX ?? 0);
    widthsAtlasPx.push((bbox?.maxX ?? 0) - (bbox?.minX ?? 0));
    glyph += quads.length;
  });
  records.count = parts.length;
  records.generation++;
  markRecordsDirty(records, 0, parts.length);

  const labelRenderer = createLabelRenderer(ctx, { targetFormat, atlases });
  const leaders = createLeaderRenderer(ctx.device, targetFormat, parts.length);
  const shellRadiiMm = sightShellRadii(frame.geometry.sclera);
  const states = new Map<string, LabelState>();
  let anchors: (readonly EyeAnchor[])[] = [];
  let anchorsPupilMm = Number.NaN;
  let visible: (readonly LayoutAnchor[])[] = [];
  let visibleKey: number[] = [];
  let lastNowMs = Number.NaN;
  let projection: OutputProjection | null = null;

  return {
    update(view, pupilRadiusMm, canvas, nowMs, flags) {
      const { width, height, pxScale, freePx } = canvas;
      if (pupilRadiusMm !== anchorsPupilMm) {
        anchors = parts.map((part) => part.anchors(frame, pupilRadiusMm));
        anchorsPupilMm = pupilRadiusMm;
      }
      const dt = Number.isNaN(lastNowMs) ? 1e6 : Math.min(250, nowMs - lastNowMs);
      lastNowMs = nowMs;
      const easeK = 1 - Math.exp(-dt / LABEL_EASE_MS);
      const fadeK = 1 - Math.exp(-dt / LABEL_FADE_MS);

      const textPx = LABEL_TEXT_CSS_PX * pxScale;
      const atlasToPx = textPx / ATLAS_FONT_SIZE;
      const centrePx = projectToPx(view.viewProj, EYE_CENTRE_MM, width, height) ?? [
        width / 2,
        height / 2,
      ];
      const focalPx = height / 2 / Math.tan((BENCH_FOV_Y_DEG * DEG) / 2);
      const range = Math.hypot(
        view.cameraPosMm[0] - EYE_CENTRE_MM[0],
        view.cameraPosMm[1] - EYE_CENTRE_MM[1],
        view.cameraPosMm[2] - EYE_CENTRE_MM[2],
      );
      // From inside, the eye fills the view: no outline to keep text off, so text sits by its dot.
      const silhouetteRadiusPx =
        range > SILHOUETTE_RADIUS_MM
          ? (focalPx * SILHOUETTE_RADIUS_MM) / Math.sqrt(range ** 2 - SILHOUETTE_RADIUS_MM ** 2)
          : 0;

      const openings = labelOpeningsOf(
        frame.geometry.irisMargin,
        pupilRadiusMm,
        flags.clipPlane ?? NO_CUT,
        view.cameraPosMm,
        shellRadiiMm,
      );
      const leaderGapPx = LEADER_TEXT_GAP_CSS_PX * pxScale;
      // A leader ends on a dot on screen: a candidate edge-on, behind the camera, out of the frame
      // or hidden is none. The sight lines are most of the frame's label cost, so a still pose reuses them.
      const poseKey = [
        ...view.viewProj,
        ...view.cameraPosMm,
        pupilRadiusMm,
        width,
        height,
        freePx.x0,
        freePx.y0,
        freePx.x1,
        freePx.y1,
        ...openings.clipPlane,
        ...parts.map((part) => (flags.subLayers[part.subLayer] ? 1 : 0)),
      ];
      if (poseKey.length !== visibleKey.length || poseKey.some((v, k) => v !== visibleKey[k])) {
        visibleKey = poseKey;
        visible = parts.map((part, i) =>
          anchors[i]!.flatMap((anchor, index): LayoutAnchor[] => {
            const facing = facingAlpha(anchor.at, anchor.normal, view.cameraPosMm);
            if (facing === 0) return [];
            const seenAt = anchor.behindCornea
              ? apparentThroughCornea(view.cameraPosMm, anchor.at)
              : anchor.at;
            const px = projectToPx(view.viewProj, seenAt, width, height);
            if (
              px == null ||
              px[0] < freePx.x0 ||
              px[0] > freePx.x1 ||
              px[1] < freePx.y0 ||
              px[1] > freePx.y1
            ) {
              return [];
            }
            const shown = isPartShown(
              flags.subLayers,
              part.subLayer,
              anchor.at,
              view.cameraPosMm,
              openings,
            );
            return shown ? [{ index, px, facing }] : [];
          }),
        );
      }
      // A part with no candidate is not laid out.
      const inputs: LayoutInput[] = parts.flatMap((part, i) => {
        const state = states.get(part.id);
        return visible[i]!.length === 0
          ? []
          : [
              {
                id: part.id,
                anchors: visible[i]!,
                widthPx: widthsAtlasPx[i]! * atlasToPx,
                previous:
                  state === undefined ? null : { side: state.side, anchorIndex: state.anchorIndex },
              },
            ];
      });
      const layoutFrame = {
        boundsPx: freePx,
        centrePx,
        silhouetteRadiusPx,
        lineHeightPx: textPx,
        padPx: LABEL_PAD_CSS_PX * pxScale,
        leaderGapPx,
        cutFacePx: cutFaceOutlinePx(
          view.viewProj,
          openings.clipPlane,
          view.cameraPosMm,
          width,
          height,
        ),
      };
      const placed = layoutLabels(inputs, layoutFrame);

      projection = {
        kind: 'pinhole',
        viewFromWorld: [1, 0, 0, 0, 1, 0, 0, 0, 1],
        camHi: [0, 0, 0],
        camLo: [0, 0, 0],
        up3: [0, 1, 0],
        sizePx: [width, height],
        centrePx: [width / 2, height / 2],
        focalPx: height,
        pxScale,
      };
      // The depth at which the style's text height comes out at `textPx`: height = em * retune * focal / D.
      const depth =
        ((row.textHeight as { mpc: number }).mpc * LABEL_EM_PX_RETUNE * projection.focalPx) /
        textPx;
      const leaderRows: number[][] = [];

      const placedInputs = placed.map((slot) => inputs.find((input) => input.id === slot.id)!);
      const eased = placed.map((slot, k) => {
        const input = placedInputs[k]!;
        const facing = input.anchors.find((anchor) => anchor.index === slot.anchorIndex)!.facing;
        let state = states.get(slot.id);
        if (state === undefined) {
          state = {
            side: slot.side,
            anchorIndex: slot.anchorIndex,
            leftPx: slot.leftPx,
            yPx: slot.yPx,
            alpha: 0,
          };
          states.set(slot.id, state);
        }
        state.side = slot.side;
        state.anchorIndex = slot.anchorIndex;
        state.leftPx += (slot.leftPx - state.leftPx) * easeK;
        state.yPx += (slot.yPx - state.yPx) * easeK;
        state.alpha += (facing - state.alpha) * fadeK;
        return state;
      });
      const widthsPx = placedInputs.map((input) => input.widthPx);
      for (const k of labelsToSnap(eased, placed, widthsPx, textPx)) {
        eased[k]!.leftPx = placed[k]!.leftPx;
        eased[k]!.yPx = placed[k]!.yPx;
      }

      placed.forEach((slot, k) => {
        const state = eased[k]!;
        const input = placedInputs[k]!;
        const partIndex = parts.findIndex((part) => part.id === slot.id);
        const recordX = state.leftPx - inkLeftAtlasPx[partIndex]! * atlasToPx;
        const base = partIndex * LABEL_RECORD_WORDS;
        records.f32[base + W.atHi] = ((recordX - width / 2) / projection!.focalPx) * depth;
        records.f32[base + W.atHi + 1] = (-(state.yPx - height / 2) / projection!.focalPx) * depth;
        records.f32[base + W.atHi + 2] = depth;
        records.f32[base + W.alpha] = state.alpha;

        if (state.alpha > 0.01) {
          const start = leaderStartPx(state, input.widthPx, slot.anchorPx, layoutFrame);
          leaderRows.push([
            start[0],
            start[1],
            slot.anchorPx[0],
            slot.anchorPx[1],
            LABEL_COLOR[0],
            LABEL_COLOR[1],
            LABEL_COLOR[2],
            state.alpha,
          ]);
        }
      });
      // A part not placed (off, cut away, hidden, out of the frame, or no room) is hidden and its easing forgotten.
      const placedIds = new Set(placed.map((slot) => slot.id));
      parts.forEach((part, i) => {
        if (placedIds.has(part.id)) return;
        states.delete(part.id);
        records.f32[i * LABEL_RECORD_WORDS + W.alpha] = 0;
      });
      markRecordsDirty(records, 0, parts.length);
      labelRenderer.set(records);
      records.dirtyFrom = records.dirtyTo;
      leaders.set(
        leaderRows,
        [width, height],
        LEADER_WIDTH_CSS_PX * pxScale,
        LEADER_DOT_RADIUS_CSS_PX * pxScale,
      );
    },
    draw(pass) {
      if (projection === null) return;
      leaders.draw(pass);
      labelRenderer.draw(pass, { projection, hoveredPick: null, selectedPick: null });
    },
  };
}
