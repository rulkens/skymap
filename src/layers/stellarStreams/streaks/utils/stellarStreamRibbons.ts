import type { StellarStreamMeta } from '../../catalog/@types/StellarStreamMeta';
import type { StellarStreamRibbons } from '../@types/StellarStreamRibbons';
import { SCALE_UNITS } from '../../../../data/scaleUnits';

const cache = new WeakMap<readonly StellarStreamMeta[], StellarStreamRibbons>();

/**
 * One pick-ribbon segment per pair of consecutive centreline points, each naming its stream.
 * Built once per meta (the slot's committed array): a cache derived purely from it, shared by the
 * upload and the draw's per-stream runs.
 */
export function stellarStreamRibbons(meta: readonly StellarStreamMeta[]): StellarStreamRibbons {
  const cached = cache.get(meta);
  if (cached) return cached;
  const count = meta.reduce((n, m) => n + Math.max(0, m.centrelineMpc.length - 1), 0);
  const columns = {
    aWorld: new Float32Array(count * 3),
    bWorld: new Float32Array(count * 3),
    halfWidthMpc: new Float32Array(count),
    stream: new Uint32Array(count),
  };
  let first = 0;
  const ranges = meta.map((m, stream) => {
    const segments = Math.max(0, m.centrelineMpc.length - 1);
    for (let i = 0; i < segments; i++) {
      const r = first + i;
      columns.aWorld.set(m.centrelineMpc[i]!, r * 3);
      columns.bWorld.set(m.centrelineMpc[i + 1]!, r * 3);
      columns.halfWidthMpc[r] = (m.ribbonWidthKpc / 2) * SCALE_UNITS.KPC_TO_MPC;
      columns.stream[r] = stream;
    }
    const range = { first, count: segments };
    first += segments;
    return range;
  });
  const built = { columns, count, ranges };
  cache.set(meta, built);
  return built;
}
