import { fake } from '../../../../helpers/fake';
/**
 * bodyTextureSlots — commit-dispatch tests for the body Layer's texture slots: commit
 * routes each entry to its renderers — `'earth'` to `setBodyMap` on Earth's map layers, every
 * other (non-ring) body to `setBodyMap` on that body's own layers, a ring strip to
 * its three consumers — and a non-Earth body's onRelease frees its texture via
 * `clearBodyMap` on its layers, per-kind so the slot's `kind` flows through. Driven through the real slot machinery with a stubbed fetch + decode.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBodyTextureSlots } from '../../../../../src/layers/body/textures/load/bodyTextureSlots';
import { useFetchMock } from '../../../../setup/fetchMock';
import { setBodyMap } from '../../../../../src/services/gpu/resources/setBodyMap';
import { clearBodyMap } from '../../../../../src/services/gpu/resources/clearBodyMap';
import { setBodyRingMap } from '../../../../../src/services/gpu/resources/setBodyRingMap';
import { setAtmosphereRingTexture } from '../../../../../src/layers/body/atmosphere/utils/setAtmosphereRingTexture';
import type { EarthRenderer } from '../../../../../src/layers/body/earth/@types/EarthRenderer';
import type { CloudShellRenderer } from '../../../../../src/layers/body/clouds/@types/CloudShellRenderer';
import type { RingRenderer } from '../../../../../src/layers/body/rings/@types/RingRenderer';
import type { TexturedBodyRenderer } from '../../../../../src/layers/body/spheres/@types/TexturedBodyRenderer';
import type { BodyTextureSinks } from '../../../../../src/layers/body/textures/@types/BodyTextureSinks';

const fetch = useFetchMock();

// The setters are shared functions with their own suite: here they are spies on the earth map layers.
vi.mock('../../../../../src/services/gpu/resources/setBodyMap', () => ({ setBodyMap: vi.fn() }));
vi.mock('../../../../../src/services/gpu/resources/clearBodyMap', () => ({
  clearBodyMap: vi.fn(),
}));
vi.mock('../../../../../src/services/gpu/resources/setBodyRingMap', () => ({
  setBodyRingMap: vi.fn(),
}));
vi.mock('../../../../../src/layers/body/atmosphere/utils/setAtmosphereRingTexture', () => ({
  setAtmosphereRingTexture: vi.fn(),
}));
const EARTH = fake<EarthRenderer>({ device: {}, resources: { maps: {} } });
const CLOUD_SHELL = fake<CloudShellRenderer>({ device: {}, resources: { maps: {} } });
const RING = fake<RingRenderer>({ device: {}, resources: { maps: {} } });
const TEXTURED = fake<TexturedBodyRenderer>({
  device: {},
  // Pre-filled, so `resourcesFor` returns these instead of creating GPU objects.
  resources: {
    bodies: {
      cache: new Map(['moon', 'mars', 'saturn'].map((id) => [id, { maps: {}, uniforms: {} }])),
    },
  },
});
const mapsOf = (id: string) => TEXTURED.resources.bodies.cache.get(id)!.maps;

function makeSinks() {
  return fake<BodyTextureSinks>({
    earthRenderer: EARTH,
    cloudShellRenderer: CLOUD_SHELL,
    texturedBodyRenderer: TEXTURED,
    ringRenderer: RING,
    atmosphereRenderer: {},
  });
}

describe('createBodyTextureSlots', () => {
  let originalCreateImageBitmap: typeof globalThis.createImageBitmap | undefined;
  let bitmap: ImageBitmap;

  beforeEach(() => {
    vi.mocked(setBodyMap).mockClear();
    vi.mocked(clearBodyMap).mockClear();
    vi.mocked(setBodyRingMap).mockClear();
    bitmap = { __bitmap: true, close: vi.fn() } as unknown as ImageBitmap;
    originalCreateImageBitmap = globalThis.createImageBitmap;
    globalThis.createImageBitmap = vi
      .fn()
      .mockResolvedValue(bitmap) as unknown as typeof globalThis.createImageBitmap;
    // A fresh Response per call: the clouds slot reads the live pointer first, and a body is read once.
    fetch.mock.mockImplementation(
      async () =>
        new Response(new Blob(['x']), { status: 200, headers: { 'content-type': 'image/jpeg' } }),
    );
  });

  afterEach(() => {
    globalThis.createImageBitmap = originalCreateImageBitmap!;
  });

  it("the 'earth:clouds' slot's commit fans ONE bitmap to both the surface renderer and the cloud shell", async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('earth:clouds')!;
    slot.load({ bodyId: 'earth', kind: 'clouds', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    // One committed cloud bitmap reaches BOTH resident consumers: the surface
    // pipeline (shadow + night occlusion) and the translucent shell.
    expect(setBodyMap).toHaveBeenCalledTimes(2);
    expect(setBodyMap).toHaveBeenCalledWith(EARTH.device, EARTH.resources.maps, 'clouds', bitmap);
    expect(setBodyMap).toHaveBeenCalledWith(
      CLOUD_SHELL.device,
      CLOUD_SHELL.resources.maps,
      'clouds',
      bitmap,
    );
  });

  it("the 'moon:normal' slot's commit routes to setBodyMap on the moon's layers with kind 'normal'", async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('moon:normal')!;
    slot.load({ bodyId: 'moon', kind: 'normal', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    // Fails if the commit collapses `kind` back to `'surface'`.
    expect(setBodyMap).toHaveBeenCalledTimes(1);
    expect(setBodyMap).toHaveBeenCalledWith(TEXTURED.device, mapsOf('moon'), 'normal', bitmap);
  });

  it("a non-'earth' body slot's onRelease frees its texture via clearBodyMap(its layers, kind)", async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('mars:surface')!;
    slot.load({ bodyId: 'mars', kind: 'surface', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    // Per-KIND release: a per-body clear would destroy a sibling kind.
    slot.release();
    expect(clearBodyMap).toHaveBeenCalledTimes(1);
    expect(clearBodyMap).toHaveBeenCalledWith(mapsOf('mars'), 'surface');
  });

  it("releasing 'earth:clouds' frees both copies: Earth's map and the cloud shell's", async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('earth:clouds')!;
    slot.load({ bodyId: 'earth', kind: 'clouds', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    slot.release();

    expect(clearBodyMap).toHaveBeenCalledTimes(2);
    expect(clearBodyMap).toHaveBeenCalledWith(EARTH.resources.maps, 'clouds');
    expect(clearBodyMap).toHaveBeenCalledWith(CLOUD_SHELL.resources.maps, 'clouds');
  });

  // Every sink copies the bitmap into its own texture, so a decoded copy kept past
  // commit (up to 128 MiB at 8k) only doubles the map's footprint.
  it('closes the bitmap once every sink has copied it', async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('earth:clouds')!;
    slot.load({ bodyId: 'earth', kind: 'clouds', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    expect(bitmap.close).toHaveBeenCalledOnce();
    const closedAt = (bitmap.close as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0]!;
    const lastCopy = vi.mocked(setBodyMap).mock.invocationCallOrder.at(-1)!;
    expect(lastCopy).toBeLessThan(closedAt);
  });

  it('closes a bitmap superseded before it reached any sink', async () => {
    const stale = { close: vi.fn() } as unknown as ImageBitmap;
    vi.mocked(globalThis.createImageBitmap)
      .mockResolvedValueOnce(stale)
      .mockResolvedValueOnce(bitmap);
    // One Response per call: a body can be read once.
    fetch.mock.mockImplementation(() =>
      Promise.resolve(
        new Response(new Blob(['x']), { status: 200, headers: { 'content-type': 'image/jpeg' } }),
      ),
    );
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get('mars:surface')!;
    void slot.load({ bodyId: 'mars', kind: 'surface', tier: 'small' });
    await slot.load({ bodyId: 'mars', kind: 'surface', tier: 'medium' });

    expect(stale.close).toHaveBeenCalledOnce();
    expect(setBodyMap).not.toHaveBeenCalledWith(TEXTURED.device, mapsOf('mars'), 'surface', stale);
  });

  it('the ring strip lands in the ring, textured-body and atmosphere renderers', async () => {
    const sinks = makeSinks();
    const slot = createBodyTextureSlots(sinks).get(
      'saturn-ring:surface',
    )!;
    slot.load({ bodyId: 'saturn-ring', kind: 'surface', tier: 'small' });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));

    expect(setBodyRingMap).toHaveBeenCalledTimes(2);
    expect(setBodyRingMap).toHaveBeenCalledWith(TEXTURED.device, mapsOf('saturn'), bitmap);
    expect(setBodyRingMap).toHaveBeenCalledWith(RING.device, RING.resources.maps, bitmap);
    expect(setAtmosphereRingTexture).toHaveBeenCalledTimes(1);
    expect(setAtmosphereRingTexture).toHaveBeenCalledWith(
      sinks.atmosphereRenderer,
      'saturn',
      bitmap,
    );
    expect(setBodyMap).not.toHaveBeenCalled();
  });
});
