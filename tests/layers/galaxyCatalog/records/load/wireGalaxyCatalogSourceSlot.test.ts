import { fake } from '../../../../helpers/fake';
/**
 * wireGalaxyCatalogSourceSlot — the per-source galaxy-catalog slot, built by the
 * Layer's `create`. Every source shares one shape: name = `${entry.id}-points`,
 * upload-on-commit, and the subscriber's provenance fact (the catalog-landed
 * pulse rides the Layer's `sourceCounts` feed instead).
 *
 * The AssetSlot retry policy and race checking are `AssetSlot.test.ts`'s; this
 * suite is about the plumbing between the registry entry, the renderer and the
 * runtime's own catalog map.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// The mint helper hands every entry this fetcher; stub it so each test
// controls the resolved catalog instead of hitting the network.
vi.mock('../../../../../src/layers/galaxyCatalog/records/load/galaxyCatalogFetcher', () => ({
  galaxyCatalogFetcher: vi.fn(),
}));

vi.mock(
  '../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog',
  () => ({
    uploadGalaxyCatalog: vi.fn().mockResolvedValue(undefined),
  }),
);
vi.mock(
  '../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/unloadGalaxyCatalog',
  () => ({
    unloadGalaxyCatalog: vi.fn().mockResolvedValue(undefined),
  }),
);

import { uploadGalaxyCatalog } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog';
import { unloadGalaxyCatalog } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/unloadGalaxyCatalog';
import { wireGalaxyCatalogSourceSlot } from '../../../../../src/layers/galaxyCatalog/records/load/wireGalaxyCatalogSourceSlot';
import { galaxyCatalogFetcher } from '../../../../../src/layers/galaxyCatalog/records/load/galaxyCatalogFetcher';
import { GALAXY_CATALOG_SOURCE_RECORD } from '../../../../../src/layers/galaxyCatalog/sources/galaxyCatalogSourceRecord';
import { installSlotReadyWake } from '../../../../../src/services/engine/wiring/installSlotReadyWake';
import type { LayerCoreDeps } from '../../../../../src/@types/engine/layer/LayerCoreDeps';
import type { GalaxyCatalog } from '../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GalaxyCatalogFacts } from '../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogFacts';
import type { GalaxyCatalogId } from '../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import type { GalaxyRecordSource } from '../../../../../src/layers/galaxyCatalog/records/@types/GalaxyRecordSource';
import { makeGalaxyCatalog } from '../../../../fixtures/makeGalaxyCatalog';

/** A zero-filled catalog: the commit builds its record source over every column. */
function fakeCloud(count: number): GalaxyCatalog {
  return makeGalaxyCatalog(count);
}

function harness() {
  const upload = vi.mocked(uploadGalaxyCatalog);
  const unload = vi.mocked(unloadGalaxyCatalog);
  upload.mockClear();
  unload.mockClear();
  const pointRenderer = { resources: { uploaded: { cache: new Map() } } } as never;
  const pickCodeOf = () => 7;
  const catalogs = new Map<GalaxyCatalogId, GalaxyCatalog>();
  const records = new Map<GalaxyCatalogId, GalaxyRecordSource>();
  const famousMeta = () => [];
  const bumpCatalogsVersion = vi.fn();
  const deps = fake<LayerCoreDeps<GalaxyCatalogFacts>>({
    publish: vi.fn(),
  });
  return {
    upload,
    unload,
    pointRenderer,
    pickCodeOf,
    catalogs,
    records,
    famousMeta,
    bumpCatalogsVersion,
    deps,
  };
}

describe('wireGalaxyCatalogSourceSlot', () => {
  beforeEach(() => vi.mocked(galaxyCatalogFetcher).mockReset());

  it('mints an idle slot named after the registry entry', () => {
    const h = harness();
    const slot = wireGalaxyCatalogSourceSlot(GALAXY_CATALOG_SOURCE_RECORD['sdss'], h.deps, h);

    expect(slot.name).toBe('sdss-points');
    expect(slot.state().kind).toBe('idle');
  });

  it('publishes the provenance tally on commit', async () => {
    const h = harness();
    vi.mocked(galaxyCatalogFetcher).mockResolvedValue(fakeCloud(42));

    const slot = wireGalaxyCatalogSourceSlot(GALAXY_CATALOG_SOURCE_RECORD['sdss'], h.deps, h);
    void slot.load({ source: 'sdss', tier: 'medium' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    expect(h.deps.publish).toHaveBeenCalledTimes(1);
    const patch = vi.mocked(h.deps.publish).mock.calls[0]![0] as {
      provenanceCounts: Record<string, unknown>;
    };
    expect(patch.provenanceCounts['sdss']).toBe(h.records.get('sdss')!.stats.provenance);
  });

  it('commit uploads the cloud to the renderer and writes it into the runtime catalogs', async () => {
    const h = harness();
    const cloud = fakeCloud(7);
    vi.mocked(galaxyCatalogFetcher).mockResolvedValue(cloud);

    const slot = wireGalaxyCatalogSourceSlot(GALAXY_CATALOG_SOURCE_RECORD['glade'], h.deps, h);
    void slot.load({ source: 'glade', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    expect(h.upload).toHaveBeenCalledOnce();
    expect(h.upload).toHaveBeenCalledWith(
      h.pointRenderer,
      GALAXY_CATALOG_SOURCE_RECORD['glade'].id,
      cloud,
      h.records.get('glade')!.stats,
      7,
    );
    expect(h.catalogs.get('glade')).toBe(cloud);
    // A stale alias row set would otherwise linger past this commit — the
    // alias index reconcile keys on this bump to know its build is out of date.
    expect(h.bumpCatalogsVersion).toHaveBeenCalledOnce();
  });

  it('a re-commit still requests a render', async () => {
    // The render wake a re-commit needs was never the commit's to give:
    // `installSlotReadyWake` fires on every `ready` transition.
    const h = harness();
    const requestRender = vi.fn();
    vi.mocked(galaxyCatalogFetcher).mockResolvedValue(fakeCloud(5));

    const slot = wireGalaxyCatalogSourceSlot(GALAXY_CATALOG_SOURCE_RECORD['sdss'], h.deps, h);
    installSlotReadyWake(
      requestRender,
      new Map([['sdss-points', slot as unknown as AssetSlot<unknown, unknown>]]),
    );

    void slot.load({ source: 'sdss', tier: 'medium' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    requestRender.mockClear();

    void slot.load({ source: 'sdss', tier: 'medium' });
    await vi.waitFor(() => expect(h.upload).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(requestRender).toHaveBeenCalled());
  });

  it('release unloads the renderer, drops the catalog and provenance, and republishes without the source', async () => {
    const h = harness();
    vi.mocked(galaxyCatalogFetcher).mockResolvedValue(fakeCloud(42));
    const slot = wireGalaxyCatalogSourceSlot(GALAXY_CATALOG_SOURCE_RECORD['sdss'], h.deps, h);
    void slot.load({ source: 'sdss', tier: 'medium' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    h.bumpCatalogsVersion.mockClear();
    vi.mocked(h.deps.publish).mockClear();

    slot.release();

    expect(slot.state().kind).toBe('idle');
    expect(slot.committed()).toBeNull();
    expect(h.unload).toHaveBeenCalledExactlyOnceWith(
      h.pointRenderer,
      GALAXY_CATALOG_SOURCE_RECORD['sdss'].id,
    );
    expect(h.catalogs.has('sdss')).toBe(false);
    expect(h.bumpCatalogsVersion).toHaveBeenCalledOnce();
    const patch = vi.mocked(h.deps.publish).mock.calls[0]![0] as {
      provenanceCounts: Record<string, unknown>;
    };
    expect(patch.provenanceCounts['sdss']).toBeUndefined();
    expect(galaxyCatalogFetcher).toHaveBeenCalledTimes(1);
  });
});
