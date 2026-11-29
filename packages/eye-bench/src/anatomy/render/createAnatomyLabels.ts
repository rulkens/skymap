/**
 * createAnatomyLabels — the bench's host for the app's own MSDF label renderer
 * (`createLabelRenderer`), plus the leaders it lacks. The renderer draws records the engine's
 * director makes; here each part's record is written by hand: its glyphs laid out once, its
 * position each frame. The record's position is the TEXT's, in a frame where the view vector is
 * the pixel's own (identity rotation, camera at the origin), because the renderer only leads a
 * label straight up from its subject; `D` below puts the record at the depth that makes the
 * style's text height come out at LABEL_TEXT_CSS_PX. The leaders and dots are the leader renderer's.
 * The eye's parts and the cells' (CELL_LABELS, in a file's µm) share one layout, so neither crowds the other.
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
import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import type { LabelState } from '../../../@types/anatomy/LabelState';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import type { LayoutInput } from '../../../@types/anatomy/LayoutInput';
import { BENCH_FOV_Y_DEG, EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { CELL_LABELS } from '../data/cellLabels.constant';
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
import { cellBodyDiscOf } from '../utils/cellBodyDiscOf';
import { cellVisibleAnchors } from '../utils/cellVisibleAnchors';
import { cutFaceOutlinePx } from '../utils/cutFaceOutlinePx';
import { cutFaceTwinsOf } from '../utils/cutFaceTwinsOf';
import { isPartShown } from '../utils/isPartShown';
import { labelOpeningsOf } from '../utils/labelOpeningsOf';
import { labelsToSnap } from '../utils/labelsToSnap';
import { layoutLabels } from '../utils/layoutLabels';
import { leaderStartPx } from '../utils/leaderStartPx';
import { projectToPx } from '../utils/projectToPx';
import { visibleAnchorsOf } from '../utils/visibleAnchorsOf';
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
  // One list for the layout: the eye's parts, then the cells' (their ids kept apart from the eye's).
  const labels = [
    ...parts.map(({ id, name }) => ({ id, name })),
    ...CELL_LABELS.map(({ id, name }) => ({ id: `cell.${id}`, name })),
  ];
  const row = LABEL_STYLES[STYLE];
  const records = createLabelRecords(labels.length, labels.length * 40, atlases.metricsByFont);
  const widthsAtlasPx: number[] = [];
  const inkLeftAtlasPx: number[] = [];
  let glyph = 0;
  labels.forEach((label, i) => {
    const { quads, bbox } = textLayoutOf(records.metricsByFont, {
      text: label.name,
      font: row.font,
      alignX: 'left',
      alignY: 'center',
    });
    writeGlyphInstances(quads, i, FONT_IDS.indexOf(row.font), records, glyph);
    writeLabelRecord(
      records,
      i,
      { text: label.name, position: [0, 0, 0], color: LABEL_COLOR },
      STYLE,
      glyph,
      quads.length,
    );
    inkLeftAtlasPx.push(bbox?.minX ?? 0);
    widthsAtlasPx.push((bbox?.maxX ?? 0) - (bbox?.minX ?? 0));
    glyph += quads.length;
  });
  records.count = labels.length;
  records.generation++;
  markRecordsDirty(records, 0, labels.length);

  const labelRenderer = createLabelRenderer(ctx, { targetFormat, atlases });
  const leaders = createLeaderRenderer(ctx.device, targetFormat, labels.length);
  const shellRadiiMm = sightShellRadii(frame.geometry.sclera);
  const cellSets: Partial<Record<CellAssetId, CellLabelSet>> = {};
  const states = new Map<string, LabelState>();
  let anchors: (readonly EyeAnchor[])[] = [];
  let anchorsPupilMm = Number.NaN;
  let candidates: (readonly EyeAnchor[])[] = [];
  let candidatesKey: number[] = [];
  let visible: (readonly LayoutAnchor[])[] = [];
  let visibleKey: number[] = [];
  let lastNowMs = Number.NaN;
  let projection: OutputProjection | null = null;

  return {
    setCell(asset, set) {
      cellSets[asset] = set;
    },
    update(eye, cells, canvas, nowMs) {
      const { width, height, pxScale, freePx } = canvas;
      const clipPlane = eye?.flags.clipPlane ?? NO_CUT;
      const pupilRadiusMm = eye?.view.pupilRadiusMm ?? anchorsPupilMm;
      if (eye !== null && pupilRadiusMm !== anchorsPupilMm) {
        anchors = parts.map((part) => part.anchors(frame, pupilRadiusMm));
        anchorsPupilMm = pupilRadiusMm;
        candidatesKey = [];
      }
      // A part's own anchors, then its cut face's: these run when the shown cut moves, not per orbit.
      const cutKey = [...clipPlane];
      if (eye !== null && cutKey.some((v, k) => v !== candidatesKey[k])) {
        candidatesKey = cutKey;
        candidates = parts.map((part, i) => [
          ...anchors[i]!,
          ...cutFaceTwinsOf(anchors[i]!, clipPlane),
          ...part.section(anchors[i]!, frame, pupilRadiusMm, clipPlane),
        ]);
      }
      const dt = Number.isNaN(lastNowMs) ? 1e6 : Math.min(250, nowMs - lastNowMs);
      lastNowMs = nowMs;
      const easeK = 1 - Math.exp(-dt / LABEL_EASE_MS);
      const fadeK = 1 - Math.exp(-dt / LABEL_FADE_MS);

      const textPx = LABEL_TEXT_CSS_PX * pxScale;
      const atlasToPx = textPx / ATLAS_FONT_SIZE;
      const focalPx = height / 2 / Math.tan((BENCH_FOV_Y_DEG * DEG) / 2);
      // The cell scene has no eye: its labels lay out round the canvas centre, with no outline.
      let centrePx: readonly [number, number] = [width / 2, height / 2];
      let silhouetteRadiusPx = 0;
      let openings: EyeOpenings | null = null;
      if (eye !== null) {
        const { view } = eye;
        centrePx = projectToPx(view.viewProj, EYE_CENTRE_MM, width, height) ?? centrePx;
        const range = Math.hypot(
          view.cameraPosMm[0] - EYE_CENTRE_MM[0],
          view.cameraPosMm[1] - EYE_CENTRE_MM[1],
          view.cameraPosMm[2] - EYE_CENTRE_MM[2],
        );
        // From inside, the eye fills the view: no outline to keep text off, so text sits by its dot.
        silhouetteRadiusPx =
          range > SILHOUETTE_RADIUS_MM
            ? (focalPx * SILHOUETTE_RADIUS_MM) / Math.sqrt(range ** 2 - SILHOUETTE_RADIUS_MM ** 2)
            : 0;
        openings = labelOpeningsOf(
          frame.geometry.irisMargin,
          pupilRadiusMm,
          clipPlane,
          view.cameraPosMm,
          shellRadiiMm,
        );
      }
      const cellSet = cells === null ? undefined : cellSets[cells.asset];
      const body =
        silhouetteRadiusPx > 0 || cells === null || cellSet === undefined
          ? null
          : cellBodyDiscOf(cells, cellSet, width, height, focalPx, pxScale);
      if (body !== null) [centrePx, silhouetteRadiusPx] = [body.centrePx, body.radiusPx];
      const leaderGapPx = LEADER_TEXT_GAP_CSS_PX * pxScale;
      // The sight lines are most of the frame's label cost, so a still pose reuses them.
      const poseKey = [
        width,
        height,
        pxScale,
        freePx.x0,
        freePx.y0,
        freePx.x1,
        freePx.y1,
        ...(eye === null || openings === null
          ? [-1]
          : [
              ...eye.view.viewProj,
              ...eye.view.cameraPosMm,
              pupilRadiusMm,
              ...openings.clipPlane,
              ...parts.map((part) => (eye.flags.subLayers[part.subLayer] ? 1 : 0)),
            ]),
        ...(cells === null || cellSet === undefined
          ? [-1]
          : [
              cells.asset === 'chain' ? 1 : 0,
              ...cells.clipFromCell,
              ...cells.flags.clipPlane,
              ...Object.values(cells.flags.parts).map((on) => (on ? 1 : 0)),
            ]),
      ];
      if (poseKey.length !== visibleKey.length || poseKey.some((v, k) => v !== visibleKey[k])) {
        visibleKey = poseKey;
        const eyeVisible = parts.map((part, i) =>
          eye === null || openings === null
            ? []
            : visibleAnchorsOf(candidates[i]!, eye.view, canvas, (anchor) =>
                isPartShown(
                  eye.flags.subLayers,
                  part.subLayer,
                  anchor,
                  eye.view.cameraPosMm,
                  openings,
                ),
              ),
        );
        visible = [...eyeVisible, ...cellVisibleAnchors(eye, cells, cellSet, canvas, focalPx)];
      }
      // A label with no candidate is not laid out.
      const inputs: LayoutInput[] = labels.flatMap((label, i) => {
        const state = states.get(label.id);
        return visible[i]!.length === 0
          ? []
          : [
              {
                id: label.id,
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
        cutFacePx:
          eye === null || openings === null
            ? null
            : cutFaceOutlinePx(
                eye.view.viewProj,
                openings.clipPlane,
                eye.view.cameraPosMm,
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
        const labelIndex = labels.findIndex((label) => label.id === slot.id);
        const recordX = state.leftPx - inkLeftAtlasPx[labelIndex]! * atlasToPx;
        const base = labelIndex * LABEL_RECORD_WORDS;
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
      // A label not placed (off, cut away, hidden, out of the frame, or no room) is hidden and its easing forgotten.
      const placedIds = new Set(placed.map((slot) => slot.id));
      labels.forEach((label, i) => {
        if (placedIds.has(label.id)) return;
        states.delete(label.id);
        records.f32[i * LABEL_RECORD_WORDS + W.alpha] = 0;
      });
      markRecordsDirty(records, 0, labels.length);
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
