/**
 * atmosphereShellUniforms — the entry→`AtmosphereUniforms` mapping shared by every
 * consumer of that record; a second builder would drift. The MVP pair rides the slab's
 * f64 `vp` and the SAME `ctx.bodyPose` closure `deriveSlabs` built it from.
 */

import type { AtmosphereDrawEntry } from '../@types/AtmosphereDrawEntry';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { Slab } from '../../../../@types/engine/frame/Slab';
import { mat4d } from 'wgpu-matrix';
import { FROXEL_SLICE_KM } from '../data/froxelVolume';
import { SCENE_RINGS } from '../../../../data/bodies/sceneRings';
import { composeBodySlabMvp } from '../../../../utils/camera/bodyCompose/composeBodySlabMvp';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import { ATMOSPHERE_UNIFORMS_LAYOUT } from '../data/atmosphereStructLayouts';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { daylightWeight } from '../utils/daylightWeight';
import { scatteringColumnAbove } from '../utils/scatteringColumnAbove';
import { sunZenithCos } from '../utils/sunZenithCos';

/** Writes the record into the renderer's scratch and returns it: copy it (`writeBuffer`) before the next call. */
export function atmosphereShellUniforms(
  atmosphere: Renderer<AtmosphereDef>,
  entry: AtmosphereDrawEntry,
  slab: Slab,
  ctx: FrameView,
  state: PassState,
): Float32Array {
  const { body, params, atmosphereTopM, camLocal, sunLocal } = entry;
  // An entry exists only where bodyPose resolved (atmosphereEntry is null for a body with no pose).
  const pose = ctx.bodyPose(body.id)!;

  const mvp = composeBodySlabMvp(slab.vp, pose.eyeRelBodyM, atmosphereTopM);
  // Inverted before narrowing (see narrowMat4).
  const invMvp = mat4d.inverse(mvp);
  // Ground/atmosphere-top radius ratio ∈ (0,1): in the proxy's local frame the
  // atmosphere top is the unit sphere and the ground sphere has this radius.
  const bottomRadius = params.planetRadiusKm / params.atmosphereTopKm;
  // Earth alone has a live exposure slider.
  const baseExposure =
    body.id === 'earth' ? state.settings.earth.atmosphereExposure : params.exposure;
  const camRadius = Math.hypot(camLocal[0], camLocal[1], camLocal[2]);
  const altitudeKm = (camRadius - bottomRadius) * params.atmosphereTopKm;
  const daylight = daylightWeight(
    scatteringColumnAbove(params.constituents, altitudeKm),
    sunZenithCos(camLocal, sunLocal),
  );
  const exposure = baseExposure * (1 + (params.daylightGain - 1) * daylight);
  // Ring annulus in LOCAL units (atmosphere top = 1); no `SCENE_RINGS` row ⇒ both
  // ratios 0, the no-ring sentinel — keeps a ring in front of the shell unblended.
  const ring = SCENE_RINGS.find((r) => r.bodyId === body.id);
  const ringInnerRatio = ring === undefined ? 0 : ring.innerRadiusKm / params.atmosphereTopKm;
  const ringOuterRatio = ring === undefined ? 0 : ring.outerRadiusKm / params.atmosphereTopKm;

  const scratch = atmosphere.resources.uniformScratch;
  writeUniforms(ATMOSPHERE_UNIFORMS_LAYOUT, scratch, {
    mvp: narrowMat4(mvp),
    sunDirLocal: sunLocal,
    bottomRadius,
    camPosLocal: camLocal,
    daylight,
    exposure,
    ringInnerRatio,
    ringOuterRatio,
    froxelSliceKm: FROXEL_SLICE_KM,
    invMvp: narrowMat4(invMvp),
  });
  return scratch;
}
