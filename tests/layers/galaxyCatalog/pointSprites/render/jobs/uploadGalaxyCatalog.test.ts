/**
 * uploadGalaxyCatalog / unloadGalaxyCatalog: the per-catalog GPU bookkeeping in `resources.catalogs`
 * (upload, replace, unload, draw order, counts), none of which touches a pipeline. The bake is
 * injected synchronous: `Worker` does not exist in Node.
 */

import { describe, expect, it, vi } from 'vitest';
import { SOURCE_IDS } from '../../../../../../src/data/sourceIds';
import { VIEW_SLOT_COUNT } from '../../../../../../src/utils/gpu/createViewSlotUniformRing';
import { createGalaxyPointRenderer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPointRenderer';
import { uploadGalaxyCatalog } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/uploadGalaxyCatalog';
import { unloadGalaxyCatalog } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/jobs/unloadGalaxyCatalog';
import { buildPointInterleavedBuffer } from '../../../../../../src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer';
import { loadedGalaxySources } from '../../../../../../src/layers/galaxyCatalog/pointSprites/utils/loadedGalaxySources';
import { totalGalaxyPoints } from '../../../../../../src/layers/galaxyCatalog/pointSprites/utils/totalGalaxyPoints';
import type { BuildRunner } from '../../../../../../src/layers/galaxyCatalog/pointSprites/@types/BuildRunner';
import type { GalaxyCatalogId } from '../../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import { destroyRenderer } from '../../../../../../src/services/gpu/destroyRenderer';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { makeGalaxyCatalog } from '../../../../../fixtures/makeGalaxyCatalog';

const STATS = { magOffset: 0, medianAbsMag: -20.5 };
const runner: BuildRunner = async (input) => buildPointInterleavedBuffer(input);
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
    uploadGalaxyCatalog(points, id, cloud(count), STATS, pickCodeOf(id), runner);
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
    const first = points.resources.catalogs.get('sdss')!;
    const spy = vi.spyOn(first.vertexBuffer, 'destroy');
    await upload('sdss', 500);
    expect(spy).toHaveBeenCalledTimes(1);
    const second = points.resources.catalogs.get('sdss')!;
    expect(second.count).toBe(500);
    expect(second.vertexBuffer).not.toBe(first.vertexBuffer);
  });

  it('allocates a vertex buffer, a fade buffer per view slot and a source buffer', async () => {
    const { device, upload } = setup();
    const before = device.calls.createBuffer.length;
    await upload('sdss', 4);
    expect(device.calls.createBuffer.length - before).toBe(VIEW_SLOT_COUNT + 2);
  });

  it('writes the pick code, not the catalog id, into SourceUniforms.sourceCode', async () => {
    const { device, upload } = setup();
    await upload('sdss', 4);
    const source = device.calls.writeBuffer.find(
      (w) => w.buffer.label === 'points-source-uniform-sdss',
    )!;
    expect(new Uint32Array((source.data as Float32Array).buffer, 0, 1)[0]).toBe(pickCodeOf('sdss'));
  });
});

describe('unloadGalaxyCatalog', () => {
  it('destroys every buffer of the catalog and forgets it, then takes a fresh upload', async () => {
    const { points, upload } = setup();
    await upload('sdss', 10);
    const entry = points.resources.catalogs.get('sdss')!;
    const spies = [entry.vertexBuffer, entry.sourceBuffer, ...entry.fade].map((b) =>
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
    const buffers = [...points.resources.catalogs.values()].flatMap((e) => [
      e.vertexBuffer,
      e.sourceBuffer,
      ...e.fade,
    ]);
    const spies = [...buffers, ...points.resources.uniforms].map((b) => vi.spyOn(b, 'destroy'));
    destroyRenderer(points);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });
});
