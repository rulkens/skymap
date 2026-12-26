import { describe, it, expect, vi } from 'vitest';
import type { DetailRegionDeps } from '../../../../../../src/@types/loading/volume/detailRegion/DetailRegionDeps';

const built: Array<{ deps: DetailRegionDeps; destroy: ReturnType<typeof vi.fn> }> = [];
vi.mock(
  '../../../../../../src/services/loading/volume/detailRegion/load/createDetailRegion',
  () => ({
    createDetailRegion: (deps: DetailRegionDeps) => {
      const region = { deps, destroy: vi.fn() };
      built.push(region);
      return { frame: () => ({ draw: null, busy: false }), destroy: region.destroy };
    },
  }),
);

import { createDetailRegionHost } from '../../../../../../src/services/loading/volume/detailRegion/load/createDetailRegionHost';

const BRICKS_BY_TIER = { small: 5, medium: 5, large: 8 };

describe('createDetailRegionHost', () => {
  it('a tier switch that changes K rebuilds the region; small ↔ medium keeps it', () => {
    const host = createDetailRegionHost({
      device: {} as GPUDevice,
      requestRender: () => {},
      rows: [{ id: 'mcpm', binBaseName: 'mcpm' }],
      attachOf: () => () => {},
    });
    const at = (tier: keyof typeof BRICKS_BY_TIER, frame: number) =>
      host.frame(new Map([['mcpm', BRICKS_BY_TIER[tier]]]), [0, 0, 0], 300, frame, 0);

    at('small', 1);
    at('medium', 2);
    expect(built).toHaveLength(1);
    at('large', 3);
    expect(built).toHaveLength(2);
    expect(built[0]!.destroy).toHaveBeenCalledOnce();
    expect(built[1]!.deps.bricksPerAxis).toBe(8);
    expect(built[1]!.deps.binBaseName).toBe('mcpm');
  });

  it("hands each region its own field's sink", () => {
    built.length = 0;
    const sinks = { mcpm: vi.fn(), 'mcpm-2mrs': vi.fn() };
    const host = createDetailRegionHost({
      device: {} as GPUDevice,
      requestRender: () => {},
      rows: [
        { id: 'mcpm', binBaseName: 'mcpm' },
        { id: 'mcpm-2mrs', binBaseName: 'mcpm-2mrs' },
      ],
      attachOf: (id) => sinks[id],
    });
    host.frame(
      new Map([
        ['mcpm', 5],
        ['mcpm-2mrs', 5],
      ]),
      [0, 0, 0],
      300,
      1,
      0,
    );
    expect(built.map((b) => b.deps.attach)).toEqual([sinks.mcpm, sinks['mcpm-2mrs']]);
  });
});
