import { fake } from '../../../../helpers/fake';
/**
 * satellitesSourceCounts — the catalog landing must be reported: it is the pulse the selection
 * reconciler re-resolves on, so without it a satellite linked before the catalog loaded never
 * gets its row.
 */

import { describe, it, expect } from 'vitest';

import { satellitesSourceCounts } from '../../../../../src/layers/satellites/catalog/load/satellitesSourceCounts';
import type { LoadState } from '../../../../../packages/shared/src/@types/loading/LoadState';
import type { SatellitesRuntime } from '../../../../../src/layers/satellites/@types/SatellitesRuntime';
import type { SatelliteCatalog } from '../../../../../src/layers/satellites/catalog/@types/SatelliteCatalog';

describe('satellitesSourceCounts', () => {
  it('reports the catalog size each time the catalog lands', async () => {
    const listeners = new Set<() => void>();
    let catalog: SatelliteCatalog | null = null;
    const runtime = fake<SatellitesRuntime>({
      slot: {
        subscribe: (fn) => {
          const listener = () => fn(fake<LoadState<ArrayBuffer>>({ kind: 'loading' }));
          listeners.add(listener);
          return () => void listeners.delete(listener);
        },
      },
      propagator: { catalog: () => catalog },
    });

    const feed = satellitesSourceCounts(runtime)[Symbol.asyncIterator]();
    const first = feed.next();
    for (const l of listeners) l(); // loading: no catalog yet, nothing to report
    catalog = fake<SatelliteCatalog>({ noradId: new Uint32Array(3) });
    for (const l of listeners) l();
    expect((await first).value).toEqual({ source: 'satellites', count: 3 });
    await feed.return?.();
  });
});
