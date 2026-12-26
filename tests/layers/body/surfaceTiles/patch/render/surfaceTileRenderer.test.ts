import { fake } from '../../../../../helpers/fake';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSurfaceTileRenderer } from '../../../../../../src/layers/body/surfaceTiles/patch/render/surfaceTileRenderer';
import type { SurfaceCutTile } from '../../../../../../src/layers/body/surfaceTiles/plan/@types/SurfaceCutTile';
import type { SurfaceTileDrawArgs } from '../../../../../../src/layers/body/surfaceTiles/patch/@types/SurfaceTileDrawArgs';
import { SURFACE_TILE_PRODUCTS } from '../../../../../../src/layers/body/surfaceTiles/format/data/surfaceTileProducts';
import { descriptorOf, fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { drawSurfaceTiles } from '../../../../../../src/layers/body/surfaceTiles/patch/render/draw/drawSurfaceTiles';
import { PATCH_INSTANCE } from '../../../../../../src/layers/body/surfaceTiles/patch/data/patchInstance.constants';
import { SURFACE_TILE_INITIAL_PATCH_CAPACITY } from '../../../../../../src/layers/body/surfaceTiles/patch/data/surfaceTileInitialPatchCapacity.constants';
import { ready } from '../../../../../../src/services/gpu/ready';

const RADIUS_M = 6_371_000;
const view = {} as GPUTextureView;

const TILE: SurfaceCutTile = fake<SurfaceCutTile>({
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
});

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

const OPTS = {
  targetFormat: 'rgba16float',
  depthFormat: 'depth32float',
  reversedZ: true,
  horizonConstants: {},
} as const;

async function build() {
  const device = fakeGpuDevice();
  const renderer = createSurfaceTileRenderer(device, OPTS);
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, renderer, view: ready(device, renderer)! };
}

afterEach(() => vi.restoreAllMocks());

describe('createSurfaceTileRenderer', () => {
  it('declares both culls of both shader variants', async () => {
    const { device } = await build();
    expect(device.calls.createRenderPipelineAsync.map((d) => d.label).sort()).toEqual([
      'surface-tile-pipeline[bare]-cull-back',
      'surface-tile-pipeline[bare]-cull-front',
      'surface-tile-pipeline[earth]-cull-back',
      'surface-tile-pipeline[earth]-cull-front',
    ]);
  });
});

describe('drawSurfaceTiles', () => {
  it('draws nothing for an empty cut', async () => {
    const { device, view } = await build();
    const { pass, commands } = fakeRenderPass(device);
    drawSurfaceTiles(pass, view, drawArgs(BARE, false, []));
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);
  });

  it('writes a cut longer than the initial buffer in full, growing the buffer', async () => {
    const { device, view } = await build();
    const { pass, commands } = fakeRenderPass(device);
    const count = SURFACE_TILE_INITIAL_PATCH_CAPACITY + 5;
    drawSurfaceTiles(
      pass,
      view,
      drawArgs(
        BARE,
        false,
        Array.from({ length: count }, () => TILE),
      ),
    );
    expect(commandsNamed(commands, 'drawIndexed')[0]!.args[1]).toBe(count);
    const patches = view.resources.patches.current!;
    expect(patches.size).toBeGreaterThanOrEqual(count * PATCH_INSTANCE.size);
    const written = device.calls.writeBuffer.find((w) => w.buffer === patches)!;
    expect(written.size).toBe((count * PATCH_INSTANCE.size) / 4);
  });

  it('both variants draw in both cull modes through the fake pass', async () => {
    const { device, view } = await build();
    const { pass, commands } = fakeRenderPass(device);

    for (const variant of [BARE, EARTH]) {
      drawSurfaceTiles(pass, view, drawArgs(variant, false));
      drawSurfaceTiles(pass, view, drawArgs(variant, true));
    }

    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(4);
    const pipelines = commandsNamed(commands, 'setPipeline').map((c) =>
      descriptorOf<GPURenderPipelineDescriptor>(c.args[0] as object),
    );
    expect(pipelines.map((d) => d.primitive!.cullMode)).toEqual(['back', 'front', 'back', 'front']);
    expect(pipelines[0]!.label).toBe('surface-tile-pipeline[bare]-cull-back');
    expect(pipelines[2]!.label).toContain('[earth]');
  });
});
