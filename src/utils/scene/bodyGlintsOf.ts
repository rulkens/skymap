import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { BodyState } from '../../@types/scene/BodyState';
import type { PlanetBody } from '../../@types/scene/PlanetBody';
import type { MeshBody } from '../../@types/scene/MeshBody';
import type { EarthBody } from '../../@types/scene/EarthBody';
import type { StarPoint } from '../../@types/rendering/StarPoint';
import { D_REF_MPC, MIN_D2_MPC2 } from '../../data/rendering/starPointDistance.constants';
import { STAR_GLOW_MIN_PX, STAR_SIZE_REF_PX } from '../../data/rendering/starCullSlack.constants';
import { GLINT_MIN_BRIGHTNESS } from '../../data/rendering/glintMinBrightness';
import { STAR_KNEE } from '../../data/starRenderConstants';
import { sunCameraCosPhase } from '../photometry/sunCameraCosPhase';
import { sphereDiscShade } from './sphereDiscShade';
import { sphereApparentMagnitude } from '../photometry/sphereApparentMagnitude';
import { bodyApparentDiameterPx } from './bodyApparentDiameterPx';
import { bodyFootprintRadiusM } from './bodyFootprintRadiusM';
import { bodyGeometricAlbedo } from './bodyGeometricAlbedo';
import { bodyGlintHandoff } from './bodyGlintHandoff';

/**
 * bodyGlintsOf — each body as the star of its apparent magnitude, for `drawStarPoints`. The
 * dimming towards the drawn body and the far dissolve scale the colour, not the flux: the star
 * knee would hide a dimmed flux until the last moment. A body with neither left is not emitted
 * (the opacity-0 house rule). Positions are rebased on the eye in f64, before the f32 upload.
 */
export function bodyGlintsOf(
  bodies: readonly (PlanetBody | MeshBody | EarthBody)[],
  input: {
    readonly states: ReadonlyMap<string, BodyState>;
    readonly camPosMpc: Readonly<Vec3>;
    readonly pxPerRad: number;
    readonly backdropFade: number;
    readonly sizePx: number;
  },
): StarPoint[] {
  const { states, camPosMpc, pxPerRad, backdropFade, sizePx } = input;
  // A point source's radius is the star shader's floor, scaled by the size slider.
  const dotDiameterPx = (2 * STAR_GLOW_MIN_PX * sizePx) / STAR_SIZE_REF_PX;
  const out: StarPoint[] = [];
  for (const body of bodies) {
    const positionMpc = states.get(body.id)!.positionMpc;
    const radiusM = bodyFootprintRadiusM(body);
    const diameterPx = bodyApparentDiameterPx({ positionMpc, radiusM, camPosMpc, pxPerRad });
    const [r, g, b] = 'albedo' in body ? body.albedo : body.glintTint;
    const peak = Math.max(r, g, b);
    // The disc's radiance is tint × shade; the dot's saturates at the knee in the hue alone.
    const discToDotRadiance =
      (peak * sphereDiscShade(sunCameraCosPhase(positionMpc, camPosMpc))) / STAR_KNEE;
    const strength =
      bodyGlintHandoff(diameterPx, body.resolvePx, dotDiameterPx, discToDotRadiance) * backdropFade;
    if (strength <= GLINT_MIN_BRIGHTNESS) continue;

    const magnitude = sphereApparentMagnitude({
      geometricAlbedo: bodyGeometricAlbedo(body),
      radiusM,
      positionMpc,
      camPosMpc,
    });
    if (!Number.isFinite(magnitude)) continue;

    const position: Vec3 = [
      positionMpc[0] - camPosMpc[0],
      positionMpc[1] - camPosMpc[1],
      positionMpc[2] - camPosMpc[2],
    ];
    // Undoes the shader's own inverse-square from 10 pc, floor included, so it draws this magnitude.
    const distanceMpc = Math.max(Math.hypot(...position), Math.sqrt(MIN_D2_MPC2));
    // The hue alone: the albedo's level is already in the magnitude.
    const scale = strength / peak;
    out.push({
      positionMpc: position,
      color: [r * scale, g * scale, b * scale],
      absMag: magnitude - 5 * Math.log10(distanceMpc / D_REF_MPC),
    });
  }
  return out;
}
