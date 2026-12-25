import type { TraceEllipse } from '../../../../@types/galaxyStructure/TraceEllipse';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import { nearestAngle } from '../../../../../src/utils/math/nearestAngle';

/** The point of an ellipse's outline at parameter `t`, turns; 0 ends the `a` axis, .25 the `b`. */
export function ellipsePoint(e: TraceEllipse, t: number, near = 0): TraceMark {
  const u = e.a * Math.cos(2 * Math.PI * t);
  const v = e.b * Math.sin(2 * Math.PI * t);
  const x = e.x + u * Math.cos(e.angle) - v * Math.sin(e.angle);
  const y = e.y + u * Math.sin(e.angle) + v * Math.cos(e.angle);
  return { angle: nearestAngle(Math.atan2(y, x), near), radius: Math.hypot(x, y) };
}
