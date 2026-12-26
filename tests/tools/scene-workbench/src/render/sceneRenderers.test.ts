/**
 * The two halves of the renderer table `tsc` cannot check: a kind added to
 * `GpuAsset` and to the table but forgotten in `SCENE_DRAW_ORDER` compiles and
 * simply never draws, and the table's `as` cast at the dispatch site would let
 * a row receive another kind's assets.
 */
import { describe, expect, it, vi } from 'vitest';

import type {
  GpuAsset,
  RenderResources,
} from '../../../../../tools/scene-workbench/src/render/renderResources';
import {
  createSceneRenderers,
  SCENE_DRAW_ORDER,
} from '../../../../../tools/scene-workbench/src/render/sceneRenderers';

// Hoisted with the mock factories: they run at import time, before a plain
// module-level `const` would have initialised.
const { drawn } = vi.hoisted(() => ({ drawn: [] as [string, unknown[]][] }));

// The root vitest config links `.wesl?static` against the app's `wesl.toml`,
// which does not include this tool's shader tree — so the factory modules are
// stubbed rather than linked.
vi.mock('../../../../../tools/scene-workbench/src/render/lidarPointRenderer', () => ({
  createLidarPointRenderer: () => ({}),
}));
vi.mock('../../../../../tools/scene-workbench/src/render/splatRenderer', () => ({
  createSplatRenderer: () => ({}),
}));
vi.mock('../../../../../tools/scene-workbench/src/render/texturedMeshRenderer', () => ({
  createTexturedMeshRenderer: () => ({}),
}));
vi.mock('../../../../../src/services/gpu/ready', () => ({
  ready: (_device: unknown, r: unknown) => r,
}));
vi.mock('../../../../../tools/scene-workbench/src/render/draw/drawLidarPoints', () => ({
  drawLidarPoints: (...args: unknown[]) => drawn.push(['pointCloud', [args[0], ...args.slice(2)]]),
}));
vi.mock('../../../../../tools/scene-workbench/src/render/draw/drawSplats', () => ({
  drawSplats: (...args: unknown[]) => drawn.push(['gaussianSplat', [args[0], ...args.slice(2)]]),
}));
vi.mock('../../../../../tools/scene-workbench/src/render/draw/drawTexturedMesh', () => ({
  drawTexturedMesh: (...args: unknown[]) => drawn.push(['mesh', [args[0], ...args.slice(2)]]),
}));

// Exhaustive by construction: a new kind fails to compile here until listed.
const ALL_KINDS: Record<GpuAsset['kind'], true> = {
  pointCloud: true,
  mesh: true,
  gaussianSplat: true,
};

describe('SCENE_DRAW_ORDER', () => {
  it('names every GpuAsset kind exactly once', () => {
    expect([...SCENE_DRAW_ORDER].sort()).toEqual(Object.keys(ALL_KINDS).sort());
  });
});

describe('createSceneRenderers', () => {
  it('gives each kind its own non-hidden assets, in draw order', () => {
    const assets: [string, GpuAsset][] = [
      ['cloud', { kind: 'pointCloud' } as GpuAsset],
      ['hidden-mesh', { kind: 'mesh' } as GpuAsset],
      ['mesh', { kind: 'mesh' } as GpuAsset],
      ['splats', { kind: 'gaussianSplat' } as GpuAsset],
    ];
    const resources = { gpuAssets: new Map(assets) } as RenderResources;
    const pass = {} as GPURenderPassEncoder;
    const display = { mesh: { wireframe: true } };

    drawn.length = 0;
    const renderers = createSceneRenderers(
      { device: {} } as Parameters<typeof createSceneRenderers>[0],
      'rgba8unorm',
    );
    renderers.draw(pass, resources, ['hidden-mesh'], display, 'perspective');

    expect(drawn).toEqual([
      ['pointCloud', [pass, [resources.gpuAssets.get('cloud')]]],
      ['mesh', [pass, [resources.gpuAssets.get('mesh')], display]],
      ['gaussianSplat', [pass, [resources.gpuAssets.get('splats')]]],
    ]);
  });

  it('skips splats under an orthographic projection', () => {
    const resources = {
      gpuAssets: new Map([['splats', { kind: 'gaussianSplat' } as GpuAsset]]),
    } as RenderResources;

    drawn.length = 0;
    const renderers = createSceneRenderers(
      { device: {} } as Parameters<typeof createSceneRenderers>[0],
      'rgba8unorm',
    );
    renderers.draw(
      {} as GPURenderPassEncoder,
      resources,
      [],
      { mesh: { wireframe: false } },
      'orthographic',
    );

    expect(drawn.map(([kind]) => kind)).not.toContain('gaussianSplat');
  });
});
