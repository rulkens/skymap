import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { DiscShift } from '../../../@types/trace/DiscShift';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';
import { nodeTangent } from './nodeTangent';
import { discToPhoto } from './discToPhoto';
import { photoToDisc } from './photoToDisc';
import { widthEnds } from './widthEnds';

/** Saved numbers are rounded to 5 places, so an untouched curve matches only this closely. */
const SAVED_TOLERANCE = 1e-4;

function isUntouched(curve: GalaxyArmCurve, traced: GalaxyArmCurve): boolean {
  return (
    curve.nodes.length === traced.nodes.length &&
    curve.nodes.every((n, i) => {
      const t = traced.nodes[i]!;
      return (
        Math.abs(n.angle - t.angle) < SAVED_TOLERANCE &&
        Math.abs(n.radius - t.radius) < SAVED_TOLERANCE &&
        Math.abs(n.width - t.width) < SAVED_TOLERANCE
      );
    })
  );
}

function shiftMark(shift: DiscShift, mark: TraceMark, near: number): TraceMark {
  const [x, y] = shift(mark.radius * Math.cos(mark.angle), mark.radius * Math.sin(mark.angle));
  return { angle: nearestAngle(Math.atan2(y, x), near), radius: Math.hypot(x, y) };
}

function shiftCurve(shift: DiscShift, curve: GalaxyArmCurve): GalaxyArmCurve {
  let near = curve.nodes[0]!.angle;
  const nodes = curve.nodes.map((node, i) => {
    const moved = shiftMark(shift, node, near);
    near = moved.angle;
    const [a, b] = widthEnds(curve.nodes, i).map((end) =>
      shift(end.radius * Math.cos(end.angle), end.radius * Math.sin(end.angle)),
    );
    const [before, after] = nodeTangent(curve.nodes, i);
    const prev = shift(
      before.radius * Math.cos(before.angle),
      before.radius * Math.sin(before.angle),
    );
    const next = shift(after.radius * Math.cos(after.angle), after.radius * Math.sin(after.angle));
    const [tx, ty] = [next[0] - prev[0], next[1] - prev[1]];
    // The band's thickness across the moved curve; its old edge points need not be square to it.
    const cross = Math.abs((a![0] - b![0]) * ty - (a![1] - b![1]) * tx);
    const width = cross / (Math.hypot(tx, ty) || 1);
    return { ...node, ...moved, width };
  });
  return { ...curve, nodes };
}

/** An outline through the change, from the images of its two semi-axes; it stays centred. */
function shiftOutline(shift: DiscShift, e: GalaxyOutline): GalaxyOutline {
  const [x, y] = shift(0, 0);
  const [cos, sin] = [Math.cos(e.angle), Math.sin(e.angle)];
  const a = shift(e.a * cos, e.a * sin);
  const b = shift(-e.b * sin, e.b * cos);
  const [px, py, qx, qy] = [a[0] - x, a[1] - y, b[0] - x, b[1] - y];
  const t = 0.5 * Math.atan2(2 * (px * qx + py * qy), px * px + py * py - qx * qx - qy * qy);
  const ux = px * Math.cos(t) + qx * Math.sin(t);
  const uy = py * Math.cos(t) + qy * Math.sin(t);
  return {
    a: Math.hypot(ux, uy),
    b: Math.hypot(qx * Math.cos(t) - px * Math.sin(t), qy * Math.cos(t) - py * Math.sin(t)),
    angle: Math.atan2(uy, ux),
  };
}

/**
 * Redraws or re-aligns the disc. What the owner placed was placed on the photo, so it is
 * rewritten in the new disc plane; curves still as traced follow the disc with the tracer.
 */
export function placeDisc(
  doc: TraceDoc,
  traceCurves: readonly GalaxyArmCurve[],
  recipeDisc: DiscGeometry | null,
  change: Partial<Pick<TraceDoc, 'drawnDisc' | 'alignment'>>,
): TraceDoc {
  const next = { ...doc, ...change };
  const from = doc.drawnDisc ?? recipeDisc;
  const to = next.drawnDisc ?? recipeDisc;
  if (!from || !to) return next;
  const shift: DiscShift = (x, y) =>
    photoToDisc(to, next.alignment, ...discToPhoto(from, doc.alignment, x, y));
  return {
    ...next,
    arms: doc.arms?.map((c) =>
      traceCurves.some((t) => isUntouched(c, t)) ? c : shiftCurve(shift, c),
    ),
    centre: doc.centre?.map((e) => shiftOutline(shift, e)),
  };
}
