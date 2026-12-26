import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { BodyState } from '../../@types/scene/BodyState';
import type { PlanetBody } from '../../@types/scene/PlanetBody';
import type { MeshBody } from '../../@types/scene/MeshBody';
import type { EarthBody } from '../../@types/scene/EarthBody';
import type { BodyGlint } from '../../@types/rendering/BodyGlint';
import { GLINT_MIN_BRIGHTNESS } from '../../data/rendering/glintMinBrightness';
import { bodyApparentDiameterPx } from './bodyApparentDiameterPx';
import { bodyFootprintRadiusM } from './bodyFootprintRadiusM';
import { bodyGlintBrightness } from './bodyGlintBrightness';

/**
 * one glint (camera-relative position, hue, size, brightness) per body whose dot adds light:
 * at or under `GLINT_MIN_BRIGHTNESS` it is never emitted (the opacity-0 house rule). The
 * position is rebased on the eye in f64 before the renderer narrows to f32: narrowing the raw
 * AU-scale anchor would already have lost the low bits.
 *
 * The draw clamps them to `MAX_GLINTS`.
 */
export function bodyGlintsOf(
  glints: readonly (PlanetBody | MeshBody | EarthBody)[],
  input: {
    readonly states: ReadonlyMap<string, BodyState>;
    readonly camPosMpc: Readonly<Vec3>;
    readonly pxPerRad: number;
    readonly backdropFade: number;
    readonly starPeakPerFlux: number;
  },
): BodyGlint[] {
  const { states, camPosMpc, pxPerRad, backdropFade, starPeakPerFlux } = input;
  const out: BodyGlint[] = [];
  for (const body of glints) {
    const positionMpc = states.get(body.id)!.positionMpc;
    const radiusM = bodyFootprintRadiusM(body);
    const diameterPx = bodyApparentDiameterPx({ positionMpc, radiusM, camPosMpc, pxPerRad });
    const tint = 'albedo' in body ? body.albedo : body.glintTint;
    const core =
      bodyGlintBrightness({
        tint,
        geometricAlbedo: 'geometricAlbedo' in body ? body.geometricAlbedo : undefined,
        radiusM,
        positionMpc,
        camPosMpc,
        diameterPx,
        resolvePx: body.resolvePx,
        starPeakPerFlux,
      }) * backdropFade;
    if (core <= GLINT_MIN_BRIGHTNESS) continue;

    // `bodyGlint/vertex.wesl` draws a radius of 2 + 6 × brightness px and multiplies the
    // colour by brightness. A radius of `resolvePx` gives the dot the disc's light at equal
    // radiance, so brightness only sets the size and the colour carries the rest.
    const brightness = (body.resolvePx - 2) / 6;
    const scale = core / brightness / Math.max(...tint);
    out.push({
      position: [
        positionMpc[0] - camPosMpc[0],
        positionMpc[1] - camPosMpc[1],
        positionMpc[2] - camPosMpc[2],
      ],
      color: [tint[0] * scale, tint[1] * scale, tint[2] * scale],
      brightness,
    });
  }
  return out;
}
