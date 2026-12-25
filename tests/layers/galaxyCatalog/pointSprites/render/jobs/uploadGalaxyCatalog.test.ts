/**
 * uploadGalaxyCatalog / unloadGalaxyCatalog: the per-catalog GPU bookkeeping in `resources.uploaded`
 * (upload, replace, unload, draw order, counts), none of which touches a pipeline. The bake runs
 * inline under Node, through the task registry.
 */

import { describe, expect, it, vi } from 'vitest';
import { SOURCE_IDS } from '../../../../../../src/data/sourceIds';
import { createGalaxyPointRenderer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPointRenderer';
import { uploadGalaxyCatalog } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog';
import { unloadGalaxyCatalog } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/unloadGalaxyCatalog';
import { loadedGalaxySources } from '../../../../../../src/layers/galaxyCatalog/pointSprites/utils/loadedGalaxySources';
import { galaxyCatalogCount } from '../../../../../../src/layers/galaxyCatalog/pointSprites/utils/galaxyCatalogCount';
import { totalGalaxyPoints } from '../../../../../../src/layers/galaxyCatalog/pointSprites/utils/totalGalaxyPoints';
import type { GalaxyCatalogId } from '../../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import { destroyRenderer } from '../../../../../../src/services/gpu/destroyRenderer';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { makeGalaxyCatalog } from '../../../../../fixtures/makeGalaxyCatalog';

const STATS = { magOffset: 0, medianAbsMag: -20.5 };
/** Distinct from the source id, so an upload that writes the id instead of the pick code fails. */
const pickCodeOf = (source: GalaxyCatalogId): number => SOURCE_IDS.indexOf(source) + 40;

const cloud = (count: number) =>
  makeGalaxyCatalog(count, {
    objIDs: new BigUint64Array(count),
    diameterKpc: new Float32Array(count).fill(30),
  });

function setup() {
  const device = fakeGpuDevice();
  const points = createGalaxyPointRenderer(device, { targetFormat: 'rgba16float' });
  const upload = (id: GalaxyCatalogId, count: number) =>
    uploadGalaxyCatalog(points, id, cloud(count), STATS, pickCodeOf(id));
  return { device, points, upload };
}

describe('uploadGalaxyCatalog', () => {
  it('sums counts across sources', async () => {
    const { points, upload } = setup();
    await upload('sdss', 100);
    await upload('2mrs', 50);
    await upload('glade', 25);
    expect(totalGalaxyPoints(points)).toBe(175);
  });

  it('lists sources in GALAXY_CATALOG_SOURCES order whatever the upload order', async () => {
    const { points, upload } = setup();
    await upload('sdss', 100);
    await upload('2mrs', 50);
    expect(loadedGalaxySources(points).map((s) => [s.source, s.count])).toEqual([
      ['2mrs', 50],
      ['sdss', 100],
    ]);
  });

  it('replaces, not appends: the prior buffers are destroyed and the count is the new one', async () => {
    const { points, upload } = setup();
    await upload('sdss', 1000);
    const first = points.resources.uploaded.cache.get('sdss')!;
    const spy = vi.spyOn(first.vertex.current!, 'destroy');
    await upload('sdss', 500);
    expect(spy).toHaveBeenCalledTimes(1);
    const second = points.resources.uploaded.cache.get('sdss')!;
    expect(galaxyCatalogCount(second.vertex.current!)).toBe(500);
    expect(second.vertex.current).not.toBe(first.vertex.current);
  });

  it('allocates a vertex buffer, one slotted fade buffer and a source buffer', async () => {
    const { device, upload } = setup();
    const before = device.calls.createBuffer.length;
    await upload('sdss', 4);
    expect(device.calls.createBuffer.length - before).toBe(3);
  });

  it('writes the pick code, not the catalog id, into SourceUniforms.sourceCode', async () => {
    const { device, upload } = setup();
    await upload('sdss', 4);
    const source = device.calls.writeBuffer.find(
      (w) => w.buffer.label === 'galaxyPoints.uploaded[sdss].source',
    )!;
    expect(new Uint32Array((source.data as Float32Array).buffer, 0, 1)[0]).toBe(pickCodeOf('sdss'));
  });

  it('shrinks the drawn sprite of famous galaxies only to their true size', async () => {
    const { device, upload } = setup();
    // Read straight after the upload: the staging array is reused by the next one.
    const glowScale = async (id: GalaxyCatalogId) => {
      await upload(id, 4);
      const source = device.calls.writeBuffer.find(
        (w) => w.buffer.label === `galaxyPoints.uploaded[${id}].source`,
      )!;
      return new Float32Array((source.data as Float32Array).buffer, 0, 4)[3];
    };
    expect(await glowScale('sdss')).toBe(1);
    expect(await glowScale('famousGalaxy')).toBe(0.25);
  });
});

describe('unloadGalaxyCatalog', () => {
  it('destroys every buffer of the catalog and forgets it, then takes a fresh upload', async () => {
    const { points, upload } = setup();
    await upload('sdss', 10);
    const entry = points.resources.uploaded.cache.get('sdss')!;
    const spies = [entry.vertex.current!, entry.source, entry.fade].map((b) =>
      vi.spyOn(b, 'destroy'),
    );
    await unloadGalaxyCatalog(points, 'sdss');
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(totalGalaxyPoints(points)).toBe(0);
    await upload('sdss', 750);
    expect(loadedGalaxySources(points).map((s) => s.count)).toEqual([750]);
  });

  it('destroyRenderer frees every loaded catalog and the uniform ring', async () => {
    const { points, upload } = setup();
    await upload('sdss', 2);
    await upload('2mrs', 3);
    const buffers = [...points.resources.uploaded.cache.values()].flatMap((e) => [
      e.vertex.current!,
      e.source,
      e.fade,
    ]);
    const spies = [...buffers, points.resources.uniforms].map((b) => vi.spyOn(b, 'destroy'));
    destroyRenderer(points);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });
});
