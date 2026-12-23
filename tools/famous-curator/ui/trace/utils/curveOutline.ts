import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import { bandOutline } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/bandOutline';

const path = (points: readonly (readonly [number, number])[]): string =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/**
 * SVG paths of a sampled curve in one panel: its crest line, the same line parted into sure and
 * unsure stretches, and its width band.
 */
export function curveOutline(
  samples: readonly GalaxyCurveNode[],
  frame: PanelFrame,
): { line: string; sure: string; doubt: string; band: string } {
  const place = (n: { angle: number; radius: number }) => frame.toPanel(n.angle, n.radius);
  const points = samples.map(place);
  // A sample's `unsure` covers the step to the next one; unbroken steps stay one dash run.
  const stretches = (unsure: boolean): string => {
    const takes = (i: number) => i >= 0 && Boolean(samples[i]!.unsure) === unsure;
    return points
      .slice(1)
      .map((to, i) => {
        if (!takes(i)) return '';
        return takes(i - 1) ? path([to]).replace('M', 'L') : path([points[i]!, to]);
      })
      .join('');
  };
  return {
    line: path(points),
    sure: stretches(false),
    doubt: stretches(true),
    band: path(bandOutline(samples).map(place)) + 'Z',
  };
}
