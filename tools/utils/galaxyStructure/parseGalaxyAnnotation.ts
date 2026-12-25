import type { GalaxyAnnotation } from '../../@types/galaxyStructure/GalaxyAnnotation';

const finite = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);

/** Refuses anything that would leave a broken seed on disk. */
export function parseGalaxyAnnotation(json: string): GalaxyAnnotation {
  const a = JSON.parse(json) as GalaxyAnnotation;
  if (a.version !== 3) throw new Error('annotation: invalid version');
  if (typeof a.id !== 'string') throw new Error('annotation: missing id');
  const disc = a.disc;
  if (!disc || ![disc.radiusPx, disc.paDeg, disc.axisRatio, ...disc.centerPx].every(finite)) {
    throw new Error('annotation: invalid disc');
  }
  if (!a.alignment || !finite(a.alignment.rotationDeg) || !(a.alignment.scale > 0)) {
    throw new Error('annotation: invalid alignment');
  }
  if (a.done !== undefined && a.done !== true) throw new Error('annotation: invalid done');
  if (a.centre !== undefined && !(a.centre.length <= 2)) {
    throw new Error('annotation: invalid centre');
  }
  for (const outline of a.centre ?? []) {
    if (![outline.a, outline.b, outline.angle].every(finite)) {
      throw new Error('annotation: invalid outline');
    }
  }
  const ids = new Set(a.arms?.map((arm) => arm.id));
  if (ids.size !== (a.arms?.length ?? 0)) throw new Error('annotation: an arm id used twice');
  for (const arm of a.arms ?? []) {
    const nodesOk = arm.nodes.every(
      (n) =>
        [n.angle, n.radius, n.width, n.contrast].every(finite) &&
        (n.unsure === undefined || n.unsure === true),
    );
    if (arm.nodes.length < 2 || !nodesOk) throw new Error('annotation: invalid curve');
    if (arm.parent !== null && !ids.has(arm.parent)) {
      throw new Error('annotation: a spur of no arm');
    }
  }
  return a;
}
