/**
 * Asset rows queue by `priority`, and a tie falls back to array order, which fetches the large
 * file ahead of the small one. So every row of the app composition owns its rank, except the
 * families that share one on purpose (ALLOWED_SHARED: shrink-only).
 */
import { describe, expect, it } from 'vitest';
import { APP_COMPOSITION } from '../../src/compositions/app';
import { expandCompanionRows } from '../../src/utils/loading/expandCompanionRows';

const runtimeStub: never = new Proxy(function () {}, {
  get: () => runtimeStub,
  apply: () => runtimeStub,
}) as never;

const ALLOWED_SHARED: ReadonlySet<number> = new Set<number>([10, 11, 82]); // body textures, mesh bodies, MCPM cubes: a family on one rank;

const sharedRanks = (rows: readonly { key: string; priority: number }[]): string[] => {
  const byRank = new Map<number, string[]>();
  for (const row of rows) byRank.set(row.priority, [...(byRank.get(row.priority) ?? []), row.key]);
  return [...byRank]
    .filter(([rank, group]) => group.length > 1 && !ALLOWED_SHARED.has(rank))
    .map(([rank, group]) => `${rank}: ${group.join(', ')}`);
};

describe('asset row priorities', () => {
  it('every asset row in APP_COMPOSITION has a distinct priority', () => {
    const rows = expandCompanionRows(
      APP_COMPOSITION.layers.flatMap((layer) => layer.assets?.(runtimeStub) ?? []),
    );
    expect(sharedRanks(rows)).toEqual([]);
  });

  it('reports two rows that share a rank', () => {
    expect(
      sharedRanks([
        { key: 'a', priority: 3 },
        { key: 'b', priority: 3 },
        { key: 'c', priority: 4 },
      ]),
    ).toEqual(['3: a, b']);
  });
});
