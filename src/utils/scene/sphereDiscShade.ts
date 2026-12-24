import { BODY_AMBIENT_LIGHT } from '../../data/bodies/bodyAmbientLight';
import { lambertSpherePhase } from '../photometry/lambertSpherePhase';

/**
 * The mean of `lib/bodyLighting.wesl`'s `litShade` over a sphere's visible disc: Lambert's
 * 2/3 at full phase, falling with the phase, over the ambient floor. A drawn sphere's linear
 * radiance per unit albedo, at any distance from the Sun or the camera.
 */
export function sphereDiscShade(cosPhase: number): number {
  return (1 - BODY_AMBIENT_LIGHT) * (2 / 3) * lambertSpherePhase(cosPhase) + BODY_AMBIENT_LIGHT;
}
