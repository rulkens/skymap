import type { StarFocusSphere } from '../../octreeCut/@types/StarFocusSphere';

/**
 * The focus sphere as `StarUniforms` fields. Every star draw writes it: the shader's focus
 * smoothstep has no safe zero state (equal radii give NaN), so a skipped write is not neutral.
 */
export function starFocusUniforms(focus: StarFocusSphere) {
  return {
    focusCenterRelCam: focus.centerRelCamMpc,
    focusApparentRadiusMpc: focus.apparentRadiusMpc,
    focusPhysicalRadiusMpc: focus.physicalRadiusMpc,
    focusBlend: focus.blend,
  };
}
