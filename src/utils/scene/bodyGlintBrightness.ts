import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { BODY_AMBIENT_LIGHT } from '../../data/bodies/bodyAmbientLight';
import { GLINT_CORE_LIMIT } from '../../data/rendering/glintCoreLimit.constants';
import { lambertSpherePhase } from '../photometry/lambertSpherePhase';
import { sphereApparentMagnitude } from '../photometry/sphereApparentMagnitude';
import { sunCameraCosPhase } from '../photometry/sunCameraCosPhase';
import { smoothstep } from '../math/smoothstep';

/** Disc diameter (device px) where the dot starts to ease to the disc's own radiance. */
const EASE_START_PX = 1;

/**
 * bodyGlintBrightness — a dot's centre value (linear HDR, max channel): an equally bright
 * star's, levelled off at `GLINT_CORE_LIMIT`, easing to the disc's radiance by `resolvePx`.
 */
export function bodyGlintBrightness(input: {
  readonly tint: Readonly<Vec3>;
  readonly geometricAlbedo: number | undefined;
  readonly radiusM: number;
  readonly positionMpc: Readonly<Vec3>;
  readonly camPosMpc: Readonly<Vec3>;
  readonly diameterPx: number;
  readonly resolvePx: number;
  /** `starPeakPerFlux`. */
  readonly starPeakPerFlux: number;
}): number {
  const { tint, positionMpc, camPosMpc, radiusM, diameterPx, resolvePx } = input;
  const [r, g, b] = tint;
  const magnitude = sphereApparentMagnitude({
    // Unmeasured bodies: the tint's Rec.709 luminance.
    geometricAlbedo: input.geometricAlbedo ?? 0.2126 * r + 0.7152 * g + 0.0722 * b,
    radiusM,
    positionMpc,
    camPosMpc,
  });
  const starPeak = input.starPeakPerFlux * 10 ** (-0.4 * magnitude);
  const starlike = GLINT_CORE_LIMIT * -Math.expm1(-starPeak / GLINT_CORE_LIMIT);
  // The mean of `lib/bodyLighting.wesl`'s `litShade` over the visible disc (Lambert's 2/3).
  const shade =
    (1 - BODY_AMBIENT_LIGHT) *
      (2 / 3) *
      lambertSpherePhase(sunCameraCosPhase(positionMpc, camPosMpc)) +
    BODY_AMBIENT_LIGHT;
  const disc = Math.max(r, g, b) * shade;
  return starlike + (disc - starlike) * smoothstep(EASE_START_PX, resolvePx, diameterPx);
}
