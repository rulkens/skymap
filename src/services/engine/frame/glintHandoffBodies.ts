import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { PlanetBody } from '../../../@types/scene/PlanetBody';
import type { MeshBody } from '../../../@types/scene/MeshBody';
import type { EarthBody } from '../../../@types/scene/EarthBody';
import { SCENE_EARTH_BODIES } from '../../../data/bodies/sceneEarthBodies';
import { sceneBodyPresentation } from './sceneBodyPresentation';

/** The bodies with a sphere on screen that may still need a dot: Earth, and the resolved ones. */
export function glintHandoffBodies(ctx: FrameView): (PlanetBody | MeshBody | EarthBody)[] {
  // Stars have no albedo and no glint form.
  const resolved = sceneBodyPresentation(ctx)
    .resolved.map(({ body }) => body)
    .filter((body): body is PlanetBody | MeshBody => 'albedo' in body);
  return [...SCENE_EARTH_BODIES, ...resolved];
}
