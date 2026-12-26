import type { ConstellationInstanceSet } from '../@types/ConstellationInstanceSet';
import type { ConstellationsArtifact } from '../@types/ConstellationsArtifact';
import { buildConstellationInstances } from './buildConstellationInstances';

const cache = new WeakMap<ConstellationsArtifact, ConstellationInstanceSet>();

/**
 * The artifact's instance data, built once per artifact (the segment set is static): a cache
 * derived purely from the committed artifact, so the draw and the upload share one build.
 */
export function constellationInstanceSet(
  artifact: ConstellationsArtifact,
): ConstellationInstanceSet {
  let set = cache.get(artifact);
  if (!set) {
    const built = buildConstellationInstances(artifact);
    set = {
      ...built,
      relativeA: new Float32Array(built.aWorld.length),
      relativeB: new Float32Array(built.bWorld.length),
    };
    cache.set(artifact, set);
  }
  return set;
}
