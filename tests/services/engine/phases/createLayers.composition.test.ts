import { fake } from '../../../helpers/fake';
/**
 * createLayers — the contribution composition: core's constants first, then
 * every Layer's, in tuple order, with each asset row's slot indexed by its key
 * and no two rows claiming one slot key.
 */

import { describe, it, expect, vi } from 'vitest';
import { createLayers } from '../../../../src/services/engine/phases/createLayers';
import { createLabelDirectorState } from '../../../../src/services/engine/labels/createLabelDirectorState';
import { LABEL_DIRECTORS } from '../../../../src/data/labels/labelDirectors';
import { createAppStore } from '../../../../src/store/createAppStore';
import { CONTENT_PASSES } from '../../../../src/services/engine/frame/passes';
import { sampledTracksAssetRow } from '../../../../src/services/bodies/sampledTracksAssetRow';
import { envBrdfAssetRow } from '../../../../src/services/engine/wiring/envBrdfAssetRow';
import { fontAtlasesAssetRow } from '../../../../src/services/engine/wiring/fontAtlasesAssetRow';
import type { Layer } from '../../../../src/@types/engine/layer/Layer';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { BootstrapDeps } from '../../../../src/@types/engine/BootstrapDeps';
import { NEAR0, COSMO } from '../../../../src/services/engine/frame/slabs';
import { bodyPickCodes } from '../../../support/layerPickCodes';
import { bodyLayerWithoutGpu } from '../../../helpers/engine/bodyLayerWithoutGpu';
import { missionsLayer } from '../../../../src/layers/missions/layer';
import { MISSION_CRAFT_IDS } from '../../../../src/layers/missions/craft/present/missionCraftIds';
import type { LayerCoreDeps } from '../../../../src/@types/engine/layer/LayerCoreDeps';
import { ALL_BODY_TEXTURE_KEYS } from '../../../../src/layers/body/textures/data/bodyTextureKeys';
import { bodyTextureSlotKey } from '../../../../src/layers/body/textures/load/bodyTextureSlotKey';
import { meshBodySlotKey } from '../../../../src/utils/meshBodies/meshBodySlotKey';
import { LAYER_SLAB_ROW_HEADROOM } from '../../../../src/data/rendering/layerSlabRowHeadroom';
import { datumOnlyTerrainHeight } from '../../../../src/utils/camera/terrain/datumOnlyTerrainHeight';
import { IDLE_SURFACE_TILE_PLAN } from '../../../../src/layers/body/surfaceTiles/plan/subsystems/idleSurfaceTilePlan';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';
import type { OrbitalElements } from '../../../../src/@types/scene/OrbitalElements';
import type { LabelName } from '../../../../src/@types/animation/LabelName';
import type { LayerGuides } from '../../../../src/@types/engine/layer/LayerGuides';
import type { SampledTrailRow } from '../../../../src/@types/engine/layer/SampledTrailRow';

function makeState(): EngineState {
  const gpu = fake<EngineState['gpu']>({
    focusUniform: {},
    uiCtx: { device: {}, context: {}, canvas: {}, hdrCapable: true },
  });
  // Spread, not nested: a whole `gpu` is not assignable into the state's DeepPartial.
  return {
    ...fake<EngineState>({
      assets: {
        fontAtlases: fontAtlasesAssetRow(),
        envBrdf: envBrdfAssetRow(gpu),
        sampledTracks: sampledTracksAssetRow(gpu),
      },
      subsystems: {
        fades: {},
        scheduler: { requestRender: vi.fn() },
        labelDirectors: LABEL_DIRECTORS.map(createLabelDirectorState),
      },
      layers: [],
      selectionKindRows: [],
    }),
    gpu,
  };
}

function makeDeps(
  layers: readonly Layer<string, unknown>[],
  store: ReturnType<typeof createAppStore>['store'],
): BootstrapDeps {
  return fake<BootstrapDeps>({
    canvas: {},
    cb: { store, setSagaContext: vi.fn() },
    composition: { layers, home: { focus: null, seedSelection: false } },
    frameRef: { current: () => {} },
    allSlots: new Map(),
    phaseLocals: { device: {}, context: {}, format: 'bgra8unorm' },
  });
}

/**
 * A Layer contributing one distinctly named row of every kind. `assetKey` and
 * `slot` are separate so a test can aim two Layers at one key.
 */
function contributingLayer(
  tag: string,
  assetKey: string,
  slot: object,
  toggle: LabelName,
): Layer<string, unknown> {
  return fake<Layer<string, unknown>>({
    name: tag,
    create: async () => ({}),
    destroy: () => {},
    passes: () => [{ name: `${tag}-pass`, enabled: () => false, draw: () => {} }],
    assets: () => [{ key: assetKey, slot, req: () => undefined, demand: 'always', priority: 1 }],
    guides: () => ({
      screenLabels: [{ slab: COSMO, toggle }],
    }),
  });
}

function worldLabelLayer(tag: string): Layer<string, unknown> {
  return fake<Layer<string, unknown>>({
    name: tag,
    create: async () => ({}),
    destroy: () => {},
    passes: () => [],
    guides: () => ({ worldLabels: [{ id: `${tag}-world`, produceLabels3D: () => ({}) }] }),
  });
}

function slabRowLayer(tag: string, anchorIds: readonly string[]): Layer<string, unknown> {
  return fake<Layer<string, unknown>>({
    name: tag,
    create: async () => ({}),
    destroy: () => {},
    passes: () => [],
    slabs: anchorIds.map((anchorId) => ({
      anchorId,
      boundingRadiusM: 1,
      footprintRadiusM: 1,
    })),
  });
}

function guidesLayer(tag: string, guides: LayerGuides): Layer<string, unknown> {
  return fake<Layer<string, unknown>>({
    name: tag,
    create: async () => ({}),
    destroy: () => {},
    passes: () => [],
    guides: () => guides,
  });
}

describe('createLayers composition', () => {
  it("composes a Layer's passes and labels after core's, and its assets in tuple order", async () => {
    const { store } = createAppStore();
    const slotA = { name: 'slot-a' };
    const slotB = { name: 'slot-b' };
    const state = makeState();
    const layers = [
      contributingLayer('a', 'a-asset', slotA, 'milkyWay'),
      contributingLayer('b', 'b-asset', slotB, 'missions'),
    ];

    await createLayers(state, makeDeps(layers, store));

    expect(state.passes.map((pass) => pass.name)).toEqual([
      ...CONTENT_PASSES.map((pass) => pass.name),
      'a-pass',
      'b-pass',
    ]);
    expect(state.assetRows.map((row) => row.key)).toEqual([
      'font-atlases',
      'env-brdf',
      'sampled-tracks',
      'a-asset',
      'b-asset',
    ]);
    expect(state.slotsByKey.get('a-asset' as never)).toBe(slotA);
    expect(state.slotsByKey.get('b-asset' as never)).toBe(slotB);
    const cosmo = state.subsystems.labelDirectors.find((d) => d.row.slab === COSMO)!;
    expect(cosmo.sources.map((source) => source.toggle)).toEqual(['milkyWay', 'missions']);
  });

  it("puts core's rows first in fetch order, always demanded", async () => {
    const { store } = createAppStore();
    const state = makeState();

    await createLayers(state, makeDeps([contributingLayer('a', 'a-asset', {}, 'milkyWay')], store));

    const byRank = [...state.assetRows].sort((a, b) => a.priority - b.priority);
    expect(byRank.map((row) => row.key)).toEqual([
      'font-atlases',
      'env-brdf',
      'a-asset',
      'sampled-tracks',
    ]);
    expect(byRank.slice(0, 2).map((row) => row.demand)).toEqual(['always', 'always']);
  });

  it("createLayers composes only the Layers' orbit-trail groups", async () => {
    const { store } = createAppStore();
    const state = makeState();
    const aRow = fake<OrbitalElements>({ id: 'a-trail' });
    const bRow = fake<OrbitalElements>({ id: 'b-trail' });
    const aRows = [aRow];
    const bRows = [bRow];
    const layers = [
      guidesLayer('a', { orbitTrails: { show: 'sStarTrails', rows: aRows } }),
      guidesLayer('b', { orbitTrails: { show: 'orbitTrails', rows: bRows } }),
    ];

    await createLayers(state, makeDeps(layers, store));

    // By reference, row for row: a structural compare would pass a copy that lost
    // the identity `orbitTrailsPass` walks.
    const groups = state.orbitTrailGroups;
    expect(groups).toHaveLength(2);
    expect(groups[0]!.rows).toBe(aRows);
    expect(groups[0]!.show).toBe('sStarTrails');
    expect(groups[1]!.rows).toBe(bRows);
  });

  it("createLayers composes the Layers' sampled-trail groups", async () => {
    const { store } = createAppStore();
    const state = makeState();
    const aRows: SampledTrailRow[] = [{ id: asSceneBodyId('a-craft'), color: [1, 0, 0] }];
    const bRows: SampledTrailRow[] = [{ id: asSceneBodyId('b-craft'), color: [0, 1, 0] }];
    const layers = [
      guidesLayer('a', { sampledTrails: { show: 'missionTrails', rows: aRows } }),
      guidesLayer('b', { sampledTrails: { show: 'orbitTrails', rows: bRows } }),
    ];

    await createLayers(state, makeDeps(layers, store));

    const groups = state.sampledTrailGroups;
    expect(groups).toHaveLength(2);
    expect(groups[0]!.rows).toBe(aRows);
    expect(groups[0]!.show).toBe('missionTrails');
    expect(groups[1]!.rows).toBe(bRows);
  });

  it('each planet is captioned once', async () => {
    const { store } = createAppStore();
    const state = makeState();

    const deps = makeDeps([bodyLayerWithoutGpu], store);
    // The body Layer publishes a `search` feed, which createLayers runs as a saga.
    (deps.cb as unknown as { runSaga: unknown }).runSaga = vi.fn();
    await createLayers(state, deps);

    const near = state.subsystems.labelDirectors.find((d) => d.row.slab === NEAR0)!;
    expect(near.sources.filter((source) => source.toggle === 'body')).toHaveLength(1);
  });

  it('body textures rank ahead of craft meshes', async () => {
    const { store } = createAppStore();
    const state = makeState();
    // The app composes missions before body, so array order alone would fetch craft meshes first.
    const missionsLayerWithoutGpu: Layer<string, unknown> = {
      ...missionsLayer,
      create: async (deps: LayerCoreDeps) => ({ meshBodies: deps.meshBodies, pickCode: 0 }),
      destroy: () => {},
    };
    const deps = makeDeps([missionsLayerWithoutGpu, bodyLayerWithoutGpu], store);
    (deps.cb as unknown as { runSaga: unknown }).runSaga = vi.fn();
    await createLayers(state, deps);

    // The queue's order: rank, then array index.
    const keys = state.assetRows
      .map((row, index) => ({ row, index }))
      .sort((a, b) => a.row.priority - b.row.priority || a.index - b.index)
      .map(({ row }) => String(row.key));
    const firstCraftMesh = Math.min(
      ...[...MISSION_CRAFT_IDS].map((id) => keys.indexOf(String(meshBodySlotKey(id)))),
    );
    const lastTexture = Math.max(
      ...ALL_BODY_TEXTURE_KEYS.map((e) =>
        keys.indexOf(String(bodyTextureSlotKey(e.bodyId, e.kind))),
      ),
    );
    expect(firstCraftMesh).toBeGreaterThan(-1);
    expect(lastTexture).toBeLessThan(firstCraftMesh);
  });

  it('composes Layer world label producers onto state.label3DProducers', async () => {
    const { store } = createAppStore();
    const state = makeState();
    const layers = [worldLabelLayer('a'), worldLabelLayer('b')];

    await createLayers(state, makeDeps(layers, store));

    expect(state.label3DProducers.map((producer) => producer.id)).toEqual(['a-world', 'b-world']);
  });

  it("composes every Layer's slabs, in tuple order", async () => {
    const { store } = createAppStore();
    const state = makeState();
    const layers = [slabRowLayer('a', ['a-anchor']), slabRowLayer('b', ['b-anchor'])];

    await createLayers(state, makeDeps(layers, store));

    expect(state.slabRows.map((row) => row.anchorId)).toEqual(['a-anchor', 'b-anchor']);
  });

  it('throws at boot when a composition’s slab rows exceed the ceiling', async () => {
    const { store } = createAppStore();
    const state = makeState();
    // One past the headroom — the GPU query set is already sized, so the
    // overflow row would draw into nothing.
    const anchorIds = Array.from({ length: LAYER_SLAB_ROW_HEADROOM + 1 }, (_, k) => `over-${k}`);

    await expect(
      createLayers(state, makeDeps([slabRowLayer('over', anchorIds)], store)),
    ).rejects.toThrow(/slab rows exceed LAYER_SLAB_ROW_HEADROOM/);
  });

  it('throws at boot when two Layers name the same slab anchorId', async () => {
    const { store } = createAppStore();
    const state = makeState();
    const layers = [slabRowLayer('a', ['shared-anchor']), slabRowLayer('b', ['shared-anchor'])];

    await expect(createLayers(state, makeDeps(layers, store))).rejects.toThrow(/shared-anchor/);
  });

  it('throws at boot when two Layers mint the same slot key', async () => {
    const { store } = createAppStore();
    const state = makeState();
    const layers = [
      contributingLayer('a', 'shared-asset', {}, 'milkyWay'),
      contributingLayer('b', 'shared-asset', {}, 'missions'),
    ];

    await expect(createLayers(state, makeDeps(layers, store))).rejects.toThrow(/shared-asset/);
  });

  it('throws at boot when an asset row declares a band its entry lacks', async () => {
    const { store } = createAppStore();
    const state = makeState();
    const layer = fake<Layer<string, unknown>>({
      name: 'bad',
      create: async () => ({}),
      destroy: () => {},
      passes: () => [],
      visibility: [{ key: 'badShow' }],
      assets: () => [
        {
          key: 'bad-asset',
          slot: {},
          req: () => undefined,
          demand: { near: { band: 'nope', edge: 'out', lead: 2, release: 4 } },
          priority: 1,
          gates: 'badShow',
        },
      ],
    });

    await expect(createLayers(state, makeDeps([layer], store))).rejects.toThrow(
      /asset row 'bad-asset'.*band 'nope'/,
    );
  });

  it('throws at boot when terrain is provided more than once', async () => {
    const { store } = createAppStore();
    const state = makeState();
    const terrainLayer = (tag: string) =>
      fake<Layer<string, unknown>>({
        name: tag,
        create: async () => ({}),
        destroy: () => {},
        passes: () => [],
        terrain: () => ({ heightAt: datumOnlyTerrainHeight }),
      });

    await expect(
      createLayers(state, makeDeps([terrainLayer('a'), terrainLayer('b')], store)),
    ).rejects.toThrow(/terrain provided twice — a and b/);
  });

  it("createLayers composes the body Layer's terrain and no core provider", async () => {
    // Bug caught: a core tile provider left beside the body Layer's throws at boot as a
    // second ground; a dropped body row would leave the camera on the flat datum.
    const { store } = createAppStore();
    const state = makeState();
    const heightAt = vi.fn(() => 42);
    const body = fake<Layer<string, unknown>>({
      ...bodyLayerWithoutGpu,
      create: async () => ({
        textureSlots: new Map(),
        atlasSlot: {},
        pickCodes: bodyPickCodes(),
        surfaceTiles: { stream: { heightAt }, plan: IDLE_SURFACE_TILE_PLAN },
      }),
    });
    const deps = makeDeps([body], store);
    (deps.cb as unknown as { runSaga: unknown }).runSaga = vi.fn();

    await createLayers(state, deps);

    expect(state.terrainHeightAt(asSceneBodyId('earth'), [1, 0, 0])).toBe(42);
    expect(heightAt).toHaveBeenCalledTimes(1);
  });

  it('routes a label source to the director owning its named slab, and throws for one naming an unknown slab', async () => {
    const { store } = createAppStore();
    const nearLayer = fake<Layer<string, unknown>>({
      name: 'near',
      create: async () => ({}),
      destroy: () => {},
      passes: () => [],
      guides: () => ({
        screenLabels: [{ slab: NEAR0, toggle: 'milkyWay' }],
      }),
    });

    const state = makeState();
    await createLayers(state, makeDeps([nearLayer], store));

    const sourcesOf = (slab: number) =>
      state.subsystems.labelDirectors
        .find((d) => d.row.slab === slab)!
        .sources.map((source) => source.toggle);
    expect(sourcesOf(NEAR0)).toEqual(['milkyWay']);
    expect(sourcesOf(COSMO)).toEqual([]);

    const bodySlabLayer = fake<Layer<string, unknown>>({
      name: 'body',
      create: async () => ({}),
      destroy: () => {},
      passes: () => [],
      guides: () => ({ screenLabels: [{ slab: 2, toggle: 'structure' }] }),
    });

    await expect(createLayers(makeState(), makeDeps([bodySlabLayer], store))).rejects.toThrow(
      /BODY\[0\]/,
    );
  });
});
