/**
 * Earth as data: what createEarthRenderer materialises, the pipelines it declares, and that
 * drawEarth records one indexed draw. Map layers have their own suite (bodyMapLayers.test.ts).
 */

import { describe, it, expect } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createEarthRenderer } from '../../../../../src/layers/body/earth/render/earthRenderer';
import { drawEarth } from '../../../../../src/layers/body/earth/render/draw/drawEarth';
import { EARTH_MAP_KINDS } from '../../../../../src/layers/body/earth/data/earthMapKinds.constants';
import { EARTH_LAYOUT } from '../../../../../src/layers/body/earth/render/layouts/earthLayout';
import { EARTH_SURFACE_UNIFORMS } from '../../../../../src/layers/body/earth/render/uniforms/earthSurfaceUniforms';
import { uploadEarthMesh } from '../../../../../src/layers/body/earth/render/jobs/uploadEarthMesh';
import { concatCubeSphereFaces } from '../../../../../src/layers/body/earth/utils/concatCubeSphereFaces';
import { EARTH_CUBESPHERE_FACE_RESOLUTION } from '../../../../../src/layers/body/earth/data/earthCubesphereFaceResolution.constants';
import { ready } from '../../../../../src/services/gpu/ready';

const OPTS = {
  targetFormat: 'rgba16float',
  depthFormat: 'depth32float',
  reversedZ: false,
  horizonConstants: {},
} as const;
const EARTH_VALUES = {
  mvp: new Float32Array(16),
  sunDirLocal: [0, 0, 1],
  roughnessBase: 0,
  camPosLocal: [0, 0, 1],
  f0: 0,
  sunIrradiance: 0,
  cloudShadowStrength: 0,
  cloudShellRadius: 1,
  ambientLight: 0,
  oceanRoughness: 0,
  sunAngularRadiusRad: 0,
  horizonRect: [0, 0, 0, 0],
} as const;
const isEarth = (d: GPURenderPipelineDescriptor) => d.label?.startsWith('earth-pipeline');

describe('createEarthRenderer', () => {
  it('materialises its uniforms and six map layers', () => {
    const device = fakeGpuDevice();
    const { resources } = createEarthRenderer(device, OPTS);
    expect(resources.uniforms.size).toBe(EARTH_SURFACE_UNIFORMS.size);
    expect([...resources.maps.placeholders.keys()].sort()).toEqual([
      'clouds',
      'horizon',
      'material',
      'night',
      'normal',
      'surface',
    ]);
  });

  it('bakes targetFormat and the cull pair into its pipelines, constants to both', async () => {
    const device = fakeGpuDevice();
    const constants = { HORIZON_SKY: 0 };
    const earth = createEarthRenderer(device, { ...OPTS, horizonConstants: constants });
    await compiled(device, ...Object.values(earth.pipelines));
    const pipelines = device.calls.createRenderPipelineAsync.filter(isEarth);
    // The pair differs only in cull mode: back, and front for a mirrored capture face.
    expect(pipelines.map((d) => d.primitive!.cullMode)).toEqual(['back', 'front']);
    expect(Array.from(pipelines[0]!.fragment!.targets!)[0]!.format).toBe('rgba16float');
    // An unpassed override silently gives phones the 16-load horizon lookup.
    expect(pipelines.map((d) => d.fragment!.constants)).toEqual([constants, constants]);
  });
});

describe('drawEarth', () => {
  it('writes the uniforms and records one indexed draw with the mirrored pipeline when asked', async () => {
    const device = fakeGpuDevice();
    const earth = createEarthRenderer(device, OPTS);
    await compiled(device, ...Object.values(earth.pipelines));
    const view = ready(device, earth)!;
    await uploadEarthMesh(earth, concatCubeSphereFaces(1));
    const { pass, commands } = fakeRenderPass(device);

    drawEarth(pass, view, EARTH_VALUES, true);

    expect(commandsNamed(commands, 'setPipeline')[0]!.args[0]).toBe(view.pipelines.front);
    expect(commandsNamed(commands, 'setVertexBuffer')).toHaveLength(3);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
    expect(device.calls.writeBuffer.some((w) => w.buffer === earth.resources.uniforms)).toBe(true);
  });
});

describe('uploadEarthMesh', () => {
  it('draws nothing before the upload, then binds each stream to its vertex slot', async () => {
    const device = fakeGpuDevice();
    const earth = createEarthRenderer(device, OPTS);
    await compiled(device, ...Object.values(earth.pipelines));
    const view = ready(device, earth)!;
    const before = fakeRenderPass(device);
    drawEarth(before.pass, view, EARTH_VALUES, false);
    expect(commandsNamed(before.commands, 'drawIndexed')).toHaveLength(0);

    const mesh = concatCubeSphereFaces(EARTH_CUBESPHERE_FACE_RESOLUTION);
    await uploadEarthMesh(earth, mesh);
    const after = fakeRenderPass(device);
    drawEarth(after.pass, view, EARTH_VALUES, false);

    const { resources } = view;
    const slots = commandsNamed(after.commands, 'setVertexBuffer').map((c) => [
      c.args[0],
      c.args[1],
    ]);
    expect(slots).toEqual([
      [0, resources.positions.current],
      [1, resources.uvs.current],
      [2, resources.tangents.current],
    ]);
    expect(resources.tangents.current!.size).toBe(mesh.tangents.byteLength);
    expect(commandsNamed(after.commands, 'drawIndexed')[0]!.args[0]).toBe(mesh.indices.length);
  });
});

describe('EARTH_MAP_KINDS', () => {
  it('numbers each map at the binding the shader declares for it', () => {
    const bound = Object.values(EARTH_LAYOUT.vars)
      .filter((row) => row.kind === 'texture')
      .map((row) => row.binding);
    expect(bound).toEqual(Object.values(EARTH_MAP_KINDS).map((row) => row.binding));
  });
});
