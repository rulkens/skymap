/**
 * The point-pick uniform values for `view`'s slab, from the current camera and settings. Equal to
 * the visual pass's for the same inputs apart from the two pick-specific fields baked in here
 * (`pickPass = 1` is the writer's argument): the none-selection sentinel, since the pick fragment
 * writes its own hit id, and `+PICK_PADDING_PX` on the point size, which widens the click target
 * for far-field point-like galaxies without growing the visible sprites. Built from plain values at
 * pick time so the pick owes nothing to the visual draw having run this frame.
 */

import type { SlabView } from '../../../../@types/engine/frame/SlabView';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { GalaxyPointDrawSettings } from '../@types/GalaxyPointDrawSettings';
import { SELECTION_NONE_SENTINEL } from '../../../../data/selectionEncoding';
import {
  PROCEDURAL_DISK_FADE_START_PX,
  PROCEDURAL_DISK_FADE_END_PX,
} from '../../lod/data/galaxyLodBands';
import { PICK_PADDING_PX } from '../data/pickPaddingPx';

export function pickPointUniformValues(
  view: SlabView,
  ctx: FrameView,
  state: PassState,
): Omit<GalaxyPointDrawSettings, 'focusBindGroup' | 'fadeOpacityOf' | 'viewSlot'> {
  const g = state.settings.galaxyCatalogs;
  const bias = state.settings.bias;
  return {
    pointSizePx: g.sizePx + PICK_PADDING_PX,
    brightness: g.brightness,
    selectedPacked: SELECTION_NONE_SENTINEL,
    camPosWorld: view.camPos,
    pxPerRad: ctx.drawPxPerRad,
    // The provenance filter culls at the shared vertex stage, so a hidden galaxy is not clickable either.
    provenance: g.provenance,
    biasMode: bias.mode,
    absMagLimit: bias.absMagLimit,
    depthFadeEnabled: g.depthFade,
    sbScale: g.sbScale,
    sbMax: g.sbMax,
    falloffStrength: g.falloffStrength,
    // One source of truth with the visual pass, so the points and disks bands cannot drift apart.
    pxFadeStart: PROCEDURAL_DISK_FADE_START_PX,
    pxFadeEnd: PROCEDURAL_DISK_FADE_END_PX,
  };
}
