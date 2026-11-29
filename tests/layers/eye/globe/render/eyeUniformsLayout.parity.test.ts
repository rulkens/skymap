/**
 * EyeUniforms WESL↔renderer parity: `createEyeRenderer` packs the struct by float index, so a
 * field added or reordered in io.wesl would shift every later field silently. This lays out the
 * struct from the shader, drives the real `setLight` and `draw` with a distinct value per field,
 * and checks each lands where the struct says.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { createEyeRenderer } from '../../../../../src/layers/eye/globe/render/createEyeRenderer';
import { EYE_SUB_LAYERS } from '../../../../../src/layers/eye/globe/data/eyeSubLayers.constant';
import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import { EYE_CUT_EDGES } from '../../../../../src/layers/eye/globe/data/cutFace/eyeCutEdges.constant';
import { EYE_END_FADE_MM } from '../../../../../src/layers/eye/globe/data/eyeEndFadeMm.constant';
import { ENVIRONMENT_MEAN_RADIANCE } from '../../../../../src/data/eye/environmentMeanRadiance.constant';
import { IRIS_PROFILE_BINS } from '../../../../../src/layers/eye/globe/data/irisProfile.constants';
import type { EyeEnvironment } from '../../../../../src/@types/eye/EyeEnvironment';
import type { EyeGeometry } from '../../../../../src/layers/eye/globe/@types/geometry/EyeGeometry';
import type { EyeRetinaOct } from '../../../../../src/layers/eye/globe/@types/retinaOct/EyeRetinaOct';
import type { EyeView } from '../../../../../src/@types/eye/EyeView';
import { environmentIrradianceTerms } from '../../../../../src/utils/eye/environmentIrradianceTerms';
import { irisRemapTables } from '../../../../../src/layers/eye/globe/utils/irisRemapTables';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import { weslStructLayout } from '../../../../helpers/wesl/weslStructLayout';

vi.mock('../../../../../src/services/gpu/lib/generateMipChain', () => ({
  generateMipChain: vi.fn(),
  mipLevelCount: () => 1,
}));

const io = readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye/io.wesl'), 'utf-8');

function mockDevice(): GPUDevice {
  return {
    createTexture: vi.fn(() => ({ createView: vi.fn(() => ({})), destroy: vi.fn() })),
    createBuffer: vi.fn(({ label }: GPUBufferDescriptor) => ({ label, destroy: vi.fn() })),
    createSampler: vi.fn(() => ({})),
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createBindGroupLayout: vi.fn(() => ({})),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipeline: vi.fn(() => ({})),
    createBindGroup: vi.fn(() => ({})),
    queue: { writeBuffer: vi.fn(), writeTexture: vi.fn(), copyExternalImageToTexture: vi.fn() },
  } as unknown as GPUDevice;
}

const part = {
  positions: new Float32Array(3),
  normals: new Float32Array(3),
  indices: new Uint32Array(3),
};
const GEOMETRY: EyeGeometry = {
  cornea: part,
  sclera: { ...part, node: 'outer shell', material: 'sclera outer', uvs: null, occlusion: null },
  opticNerve: [],
  surfaces: Object.fromEntries(
    EYE_SUB_LAYERS.map((row) => [row.id, []]),
  ) as unknown as EyeGeometry['surfaces'],
  irisProfileZ: Float32Array.from({ length: IRIS_PROFILE_BINS }, (_, i) => -4 + 0.01 * i),
  irisRootRadiusMm: 6.652,
  irisMargin: { centreRadiusMm: 2, centreZMm: 301, tubeRadiusMm: 302 },
  lensFront: { centreZMm: 303, radiusMm: 304 },
};
// The smallest scan the retina layers' mesh builds from: 2 x 2 px, six boundaries 1 row apart.
const RETINA_OCT = {
  oct: {
    umPerPx: 10,
    umPerRow: 3,
    pitCentrePx: [0, 0],
    layers: { width: 2, height: 2, names: ['a', 'b', 'c', 'd', 'e', 'f'], codesPerRow: 1 },
    volume: {
      dims: [2, 2, 8],
      originPx: [0, 0],
      bmFlatRow: 6,
      vitreousCode: 0,
      valueRange: [0, 1],
    },
  } as unknown as EyeRetinaOct,
  codes: Uint16Array.from({ length: 24 }, (_, i) => Math.floor(i / 4)),
};
const CLIP_PLANE = [401, 402, 403, 404] as const;
const ENVIRONMENT: EyeEnvironment = {
  faceSize: 1,
  mipCount: 1,
  cube: new ArrayBuffer(48),
  shRadiance: Array.from({ length: 9 }, (_, i) => [500 + i, 600 + i, 700 + i] as const),
  exposureScale: 3,
};

it('every field the WGSL struct declares lands at its offset', () => {
  const device = mockDevice();
  const bitmap = { width: 1, height: 1 } as ImageBitmap;
  const renderer = createEyeRenderer(
    device,
    { colorFormat: 'rgba16float', depthFormat: 'depth24plus', sampleCount: 1, reversedZ: false },
    GEOMETRY,
    {
      iris: bitmap,
      sclera: bitmap,
      nerveSheath: bitmap,
      retinaMaterial: bitmap,
      retinaRelief: bitmap,
      tissue: bitmap,
    },
    {
      albedoScale: [1, 1, 1],
      dMax: 1,
      normalScale: 0.2,
      oxy: [0, 1, 0],
      deoxy: [0, 1, 0],
      centreZMm: -13,
      edgePsiDeg: 112,
    },
    new ArrayBuffer(1),
    RETINA_OCT,
    {
      originMm: [0, 0, -24],
      axis: [0, 0, -1],
      reference: [1, 0, 0],
      vRangeMm: [-10, 25],
      size: [1, 1],
      reliefRangeMm: 0.06,
      dryMm: [12.7, 15],
      duraRoughness: 0.45,
    },
    () => {},
  );
  const rotation = 0.7;
  renderer.setLight(ENVIRONMENT, rotation);
  const view: EyeView = {
    viewProj: Float32Array.from({ length: 16 }, (_, i) => 100 + i),
    cameraPosMm: [201, 202, 203],
    pupilRadiusMm: 2.5,
  };
  renderer.draw(
    {
      setBindGroup: vi.fn(),
      setPipeline: vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer: vi.fn(),
      drawIndexed: vi.fn(),
      draw: vi.fn(),
    } as unknown as GPURenderPassEncoder,
    view,
    {
      subLayers: Object.fromEntries(
        EYE_SUB_LAYERS.map((row) => [row.id, true]),
      ) as EyeDrawFlags['subLayers'],
      clipPlane: CLIP_PLANE,
      cutEdge: 'ghost',
    },
  );

  const write = vi
    .mocked(device.queue.writeBuffer)
    .mock.calls.find((call) => call[0].label === 'eye-uniforms');
  if (!write) throw new Error('draw wrote no uniforms');
  const scratch = write[2] as Float32Array;
  const remap = pupilRemap(view.pupilRadiusMm, GEOMETRY.irisRootRadiusMm);
  const tables = irisRemapTables(GEOMETRY.irisProfileZ, remap);
  const exposure = ENVIRONMENT.exposureScale * ENVIRONMENT_MEAN_RADIANCE;
  const sentinels: Record<string, ArrayLike<number>> = {
    viewProj: view.viewProj,
    cameraPosMm: view.cameraPosMm,
    endFadeMm: [EYE_END_FADE_MM],
    irisMargin: [301, 302],
    lensFront: [303, 304],
    // The iris relief's shadows, on when the flags leave them out.
    pupil: [remap.pupilRadiusMm, remap.rootRadiusMm, tables.entriesPerMm, 1],
    irisSegments: Array.from(tables.profileZ.slice(0, -1)).flatMap((z, i) => [
      z,
      tables.profileZ[i + 1]!,
      tables.restRadiusMm[i]!,
      tables.restRadiusMm[i + 1]!,
    ]),
    envLight: [Math.cos(rotation), Math.sin(rotation), exposure, 1],
    envIrradiance: environmentIrradianceTerms(ENVIRONMENT.shRadiance, exposure),
    clipPlane: CLIP_PLANE,
    // Refracting, and the muscles drawn (their occlusion shades the globe).
    cutEdge: [EYE_CUT_EDGES.ghost.bevelMm, EYE_CUT_EDGES.ghost.ghostMm, 1, 1],
  };
  const struct = weslStructLayout(io, 'EyeUniforms', 'uniform');
  for (const { name, offset } of struct.fields) {
    if (name.startsWith('_pad')) continue;
    const expected = sentinels[name];
    if (!expected) throw new Error(`no sentinel for field '${name}'`);
    const at = offset / 4;
    expect(Array.from(scratch.subarray(at, at + expected.length)), name).toEqual(
      Array.from(expected, (v) => Math.fround(v)),
    );
  }
  expect(scratch.byteLength).toBe(struct.size);
  const created = vi.mocked(device.createBuffer).mock;
  const index = created.results.findIndex((result) => result.value === write[0]);
  expect(created.calls[index]?.[0].size).toBe(struct.size);
});
