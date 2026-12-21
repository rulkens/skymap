import type { ViewPose } from '../../../../@types/engine/ViewPose';

/**
 * parseViewParam — the workbench's `?view=az,el,dist[,tx,ty,tz]` deep link,
 * so a perf pose or a bug report is one URL. Anything but three or six finite
 * numbers is null: a half-parsed pose would land the camera somewhere
 * plausible but wrong.
 */
export function parseViewParam(search: string): ViewPose | null {
  const raw = new URLSearchParams(search).get('view');
  if (raw === null) return null;
  const parts = raw.split(',');
  if (parts.length !== 3 && parts.length !== 6) return null;
  const n = parts.map((p) => (p.trim() === '' ? NaN : Number(p)));
  if (!n.every(Number.isFinite)) return null;
  const [az, el, dist, tx, ty, tz] = n as [number, number, number, number?, number?, number?];
  return { az, el, dist, target: [tx ?? 0, ty ?? 0, tz ?? 0] };
}
