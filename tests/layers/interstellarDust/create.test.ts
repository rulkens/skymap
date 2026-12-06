/** create — the one detail region reaches every renderer that reads it, not just the first. */

import { describe, expect, it, vi } from 'vitest';

import type { DetailRegionHostDeps } from '../../../src/@types/loading/volume/detailRegion/DetailRegionHostDeps';
import type { LayerCoreDeps } from '../../../src/@types/engine/layer/LayerCoreDeps';
import type { InterstellarDustFieldId } from '../../../src/layers/interstellarDust/@types/InterstellarDustFieldId';
import { create } from '../../../src/layers/interstellarDust/create';
import { EDENHOFER_DUST_ENTRY } from '../../../src/layers/interstellarDust/sources/edenhofer-dust';

const hostDeps = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('../../../src/services/loading/volume/detailRegion/load/createDetailRegionHost', () => ({
  createDetailRegionHost: (deps: unknown) => {
    hostDeps.current = deps;
    return { frame: vi.fn(), destroy: vi.fn() };
  },
}));

vi.mock('../../../src/layers/interstellarDust/extinction/render/dustExtinctionRenderer', () => ({
  createDustExtinctionRenderer: () => ({ attachRegion: vi.fn(), draw: vi.fn(), destroy: vi.fn() }),
}));

vi.mock('../../../src/layers/interstellarDust/glow/render/createDustGlow', () => ({
  createDustGlow: () => ({ renderer: { attachRegion: vi.fn() }, destroy: vi.fn() }),
}));

describe('interstellarDust create', () => {
  it('one attached region texture reaches both renderers, and so does its detach', () => {
    const runtime = create({
      ctx: { device: { createTexture: () => ({}) } as unknown as GPUDevice },
      requestRender: () => {},
    } as unknown as LayerCoreDeps);
    const attach = (hostDeps.current as DetailRegionHostDeps<InterstellarDustFieldId>).attachOf(
      EDENHOFER_DUST_ENTRY.id,
    );
    const texture = {} as GPUTexture;

    attach(texture);
    attach(null);

    expect(vi.mocked(runtime.extinction.attachRegion).mock.calls).toEqual([[texture], [null]]);
    expect(vi.mocked(runtime.glow.renderer.attachRegion).mock.calls).toEqual([
      [EDENHOFER_DUST_ENTRY.id, texture],
      [EDENHOFER_DUST_ENTRY.id, null],
    ]);
  });
});
