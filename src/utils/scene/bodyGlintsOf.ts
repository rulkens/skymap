/**
 * bodyGlintsOf — one glint (camera-relative position, albedo tint, brightness) per body whose
 * brightness survives phase x near cross-fade x far dissolve. A glint at or under `GLINT_MIN_BRIGHTNESS` adds no light, so it is never emitted (the
 * opacity-0 house rule). The position is rebased on the eye in f64 before the renderer
 * narrows to f32: narrowing the raw AU-scale anchor would already have lost the low bits.
 */

import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { BodyState } from '../../@types/scene/BodyState';
import type { PlanetBody } from '../../@types/scene/PlanetBody';
import type { MeshBody } from '../../@types/scene/MeshBody';
import type { BodyGlint } from '../../@types/rendering/BodyGlint';
import { GLINT_MIN_BRIGHTNESS } from '../../data/rendering/glintMinBrightness';
import { bodyApparentDiameterPx } from './bodyApparentDiameterPx';
import { bodyFootprintRadiusM } from './bodyFootprintRadiusM';
import { bodyGlintBrightnessOf } from './bodyGlintBrightnessOf';

/** The glints above GLINT_MIN_BRIGHTNESS; the draw clamps them to `MAX_GLINTS`. */
export function bodyGlintsOf(
  glints: readonly (PlanetBody | MeshBody)[],
  input: {
    readonly states: ReadonlyMap<string, BodyState>;
    readonly camPosMpc: Readonly<Vec3>;
    readonly pxPerRad: number;
    readonly backdropFade: number;
  },
): BodyGlint[] {
  const { states, camPosMpc, pxPerRad, backdropFade } = input;
  const out: BodyGlint[] = [];
  for (const body of glints) {
    const positionMpc = states.get(body.id)!.positionMpc;
    const diameterPx = bodyApparentDiameterPx({
      positionMpc,
      radiusM: bodyFootprintRadiusM(body),
      camPosMpc,
      pxPerRad,
    });
    const brightness = bodyGlintBrightnessOf(
      body.albedo,
      positionMpc,
      camPosMpc,
      diameterPx,
      backdropFade,
    );
    if (brightness <= GLINT_MIN_BRIGHTNESS) continue;

    out.push({
      position: [
        positionMpc[0] - camPosMpc[0],
        positionMpc[1] - camPosMpc[1],
        positionMpc[2] - camPosMpc[2],
      ],
      color: body.albedo,
      brightness,
    });
  }
  return out;
}
