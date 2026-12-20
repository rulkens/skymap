import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSurfaceTileRenderer } from '../../../../../../src/layers/body/surfaceTiles/patch/render/surfaceTileRenderer';
import type { SurfaceCutTile } from '../../../../../../src/layers/body/surfaceTiles/plan/@types/SurfaceCutTile';
import type { SurfaceTileDrawArgs } from '../../../../../../src/layers/body/surfaceTiles/patch/@types/SurfaceTileDrawArgs';
import { SURFACE_TILE_PRODUCTS } from '../../../../../../src/layers/body/surfaceTiles/format/data/surfaceTileProducts';
import { descriptorOf, fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../../helpers/gpu/fakePass';

const RADIUS_M = 6_371_000;
const view = {} as GPUTextureView;

const TILE: SurfaceCutTile = {
  id: { z: 8, x: 1, y: 1 },
  anchor: { lon0Rad: 0, lat0Rad: 0, dLonRad: 0.1, dLatRad: 0.1 },
  albedo: {
    slot: 0,
    atlasUvOrigin: [0, 0],
    atlasUvScale: [0.1, 0.1],
    readyAtMs: 0,
    fallback: null,
  },
  height: { slot: 0, levelDelta: 0, originPosts: [0, 0] },
  standalone: { night: null, horizon: null },
  edgeCoarser: [0, 0, 0, 0],
} as unknown as SurfaceCutTile;

const BARE = { effects: [], effectInputs: {} } as const;
const EARTH = {
  effects: ['cloudShadows', 'materialMap', 'nightLights'],
  effectInputs: {
    materialMap: { view, oceanRoughness: 0.1 },
    nightLights: { view },
    cloudShadows: { view, strength: 0.5, shellRadius: 1.01 },
  },
} as const;

function drawArgs(
  variant: Pick<SurfaceTileDrawArgs, 'effects' | 'effectInputs'>,
  mirrored: boolean,
  tiles: readonly SurfaceCutTile[] = [TILE],
): SurfaceTileDrawArgs {
  return {
    tiles,
    eyeRelBodyM: [RADIUS_M + 1000, 0, 0],
    radiusM: RADIUS_M,
    vp: new Float32Array(16),
    mirrored,
    sunDirLocal: [1, 0, 0],
    sunAngularRadiusRad: 0.0047,
    ...variant,
    shading: { roughnessBase: 0.5, f0: 0.04, sunIrradiance: 1 },
    ambientLight: 0.05,
    debugLodOverlay: false,
    noDisplacement: false,
    noSkirts: false,
    noShadows: true,
    meshShadows: null,
    atlasViews: Object.fromEntries(SURFACE_TILE_PRODUCTS.map((p) => [p, view])) as Record<
      (typeof SURFACE_TILE_PRODUCTS)[number],
      GPUTextureView
    >,
  };
}

async function build() {
  const device = fakeGpuDevice();
  const renderer = await createSurfaceTileRenderer(
    device,
    'rgba16float',
    'depth32float',
    true,
    8,
    {},
  );
  const surfacePipelines = () =>
    device.calls.createRenderPipelineAsync.filter((d) => d.label?.startsWith('surface-tile'));
  return { device, renderer, surfacePipelines };
}

afterEach(() => vi.restoreAllMocks());

describe('createSurfaceTileRenderer — pipelines compile on first use', () => {
  it('compiles nothing at construction', async () => {
    const { renderer, surfacePipelines } = await build();
    expect(surfacePipelines()).toHaveLength(0);
    expect(renderer.pending).toBe(false);
  });

  it('the first draw with tiles starts one build and draws no tiles while it is pending', async () => {
    const { device, renderer, surfacePipelines } = await build();
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, drawArgs(BARE, false));
    renderer.draw(pass, drawArgs(BARE, false));

    expect(renderer.pending).toBe(true);
    // Two variants, each in both cull modes, started together and only once.
    expect(surfacePipelines()).toHaveLength(4);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);

    await vi.waitFor(() => expect(renderer.pending).toBe(false));
  });

  it('draws nothing and starts no build for an empty cut', async () => {
    const { device, renderer, surfacePipelines } = await build();
    renderer.draw(fakeRenderPass(device).pass, drawArgs(BARE, false, []));
    expect(renderer.pending).toBe(false);
    expect(surfacePipelines()).toHaveLength(0);
  });

  it('once built, both variants draw in both cull modes through the fake pass', async () => {
    const { device, renderer } = await build();
    renderer.draw(fakeRenderPass(device).pass, drawArgs(BARE, false));
    await vi.waitFor(() => expect(renderer.pending).toBe(false));
    const { pass, commands } = fakeRenderPass(device);

    for (const variant of [BARE, EARTH]) {
      renderer.draw(pass, drawArgs(variant, false));
      renderer.draw(pass, drawArgs(variant, true));
    }

    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(4);
    const pipelines = commandsNamed(commands, 'setPipeline').map((c) =>
      descriptorOf<GPURenderPipelineDescriptor>(c.args[0] as object),
    );
    expect(pipelines.map((d) => d.primitive!.cullMode)).toEqual(['back', 'front', 'back', 'front']);
    expect(pipelines[0]!.label).toBe('surface-tile-pipeline[]-cull-back');
    expect(pipelines[2]!.label).toContain('cloudShadows+materialMap+nightLights');
  });

  it('a rejected build logs once, clears pending and never retries', async () => {
    const { device, renderer } = await build();
    const create = vi
      .spyOn(device, 'createRenderPipelineAsync')
      .mockRejectedValue(new Error('compile failed'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, drawArgs(BARE, false));
    await vi.waitFor(() => expect(renderer.pending).toBe(false));
    const attempts = create.mock.calls.length;
    renderer.draw(pass, drawArgs(BARE, false));
    renderer.draw(pass, drawArgs(BARE, false));

    expect(error).toHaveBeenCalledTimes(1);
    expect(renderer.pending).toBe(false);
    expect(create).toHaveBeenCalledTimes(attempts);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);
  });

  it('drops pipelines that arrive after destroy', async () => {
    const { device, renderer } = await build();
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, drawArgs(BARE, false));
    renderer.destroy();
    await vi.waitFor(() => expect(renderer.pending).toBe(false));
    renderer.draw(pass, drawArgs(BARE, false));

    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);
  });
});
