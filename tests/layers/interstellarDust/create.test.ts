import { fake } from '../../helpers/fake';
/** create — the one detail region reaches both marches, and its detach is seen by both. */

import { describe, expect, it, vi } from 'vitest';

import type { DetailRegionHostDeps } from '../../../src/@types/loading/volume/detailRegion/DetailRegionHostDeps';
import type { LayerCoreDeps } from '../../../src/@types/engine/layer/LayerCoreDeps';
import type { InterstellarDustFieldId } from '../../../src/layers/interstellarDust/@types/InterstellarDustFieldId';
import { create } from '../../../src/layers/interstellarDust/create';
import { EDENHOFER_DUST_ENTRY } from '../../../src/layers/interstellarDust/sources/edenhofer-dust';

const hostDeps = vi.hoisted(() => ({ current: null as unknown }));
const released = vi.hoisted(() => vi.fn());
const regions = vi.hoisted(() => ({ cache: new Map() }));
vi.mock('../../../src/services/loading/volume/detailRegion/load/createDetailRegionHost', () => ({
  createDetailRegionHost: (deps: unknown) => {
    hostDeps.current = deps;
    return { frame: vi.fn(), destroy: vi.fn() };
  },
}));
vi.mock('../../../src/services/gpu/resources/releaseResources', () => ({
  releaseResources: released,
}));
vi.mock('../../../src/services/gpu/renderers/volumeField/render/volumeFieldRenderer', () => ({
  createVolumeFieldRenderer: () => ({ resources: { regions, jitterMask: {} } }),
}));
vi.mock('../../../src/services/gpu/renderers/volumeField/render/volumeLevelsRenderer', () => ({
  createVolumeLevelsRenderer: () => ({}),
}));
vi.mock('../../../src/services/gpu/renderers/upsample/render/additiveUpsampleRenderer', () => ({
  createAdditiveUpsampleRenderer: () => ({}),
}));
vi.mock('../../../src/layers/interstellarDust/extinction/render/dustExtinctionRenderer', () => ({
  createDustExtinctionRenderer: () => ({}),
}));

describe('interstellarDust create', () => {
  it('one attached region texture is the one both marches read, and its detach clears it', async () => {
    const runtime = await create(
      fake<LayerCoreDeps>({
        ctx: { device: {} as GPUDevice },
        requestRender: () => {},
      }),
    );
    const attach = (hostDeps.current as DetailRegionHostDeps<InterstellarDustFieldId>).attachOf(
      EDENHOFER_DUST_ENTRY.id,
    );
    const texture = {} as GPUTexture;

    attach(texture);
    expect(runtime.regionTextures.get(EDENHOFER_DUST_ENTRY.id)).toBe(texture);
    attach(null);

    expect(runtime.regionTextures.has(EDENHOFER_DUST_ENTRY.id)).toBe(false);
    expect(released).toHaveBeenCalledWith(regions, EDENHOFER_DUST_ENTRY.id);
  });
});
