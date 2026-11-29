/**
 * createChromatinRenderer — the chromatin cube (bakeChromatinCube.py) repeated through one cell
 * file's nucleus: whole cube turns per tile, kept to the envelope mask, thinned and grown with
 * distance (chromatinLod.constants.ts). When the camera or cut moves the CPU culls tiles and near
 * chunks and writes the drawn tiles' f64-folded maps and the entries; the GPU draws one instanced quad per item and one
 * ribbon per near linker, a handful of draws in all (planChromatinDraw). Group 0 is the cell
 * renderer's light layout, bound by it; group 1 is this file's (retinalCells/chromatin/io.wesl).
 */
import vertexCode from '../../../../services/gpu/shaders/retinalCells/chromatin/vertex.wesl?static';
import fragmentCode from '../../../../services/gpu/shaders/retinalCells/chromatin/fragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { frustumPlanesFromViewProj } from '../../../../utils/camera/frustum/frustumPlanesFromViewProj';
import { hexToLinearRgb } from '../../../../utils/color/hexToLinearRgb';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import type { EyeRendererOptions } from '../../../../@types/eye/EyeRendererOptions';
import type { AffineRows } from '../../chain/@types/AffineRows';
import type { CellDrawFlags } from '../../chain/@types/CellDrawFlags';
import type { ChromatinCube } from '../@types/ChromatinCube';
import type { ChromatinPlan } from '../@types/ChromatinPlan';
import type { ChromatinRenderer } from '../@types/ChromatinRenderer';
import type { NucleusMask } from '../@types/NucleusMask';
import { affineColumnMajor } from '../../chain/utils/affineColumnMajor';
import {
  CHROMATIN_CORNERS,
  CHROMATIN_FULL_DETAIL_NM,
  CHROMATIN_GROWTH_CAP_LEVELS,
  CHROMATIN_SEEN_DEPTH_UM,
  CHROMATIN_TILE_UM,
  CHROMATIN_WHOLE_TILE_FIRST,
} from '../data/chromatinLod.constants';
import {
  CHROMATIN_COLOUR,
  CHROMATIN_DNA_COLOUR,
  CHROMATIN_FOG_LENGTH_NM,
  CHROMATIN_MACHINE_COLOUR,
  CHROMATIN_WALL_COLOUR,
} from '../data/chromatinLook.constants';
import {
  CHROMATIN_FRAME_BYTES,
  CHROMATIN_TILE_BYTES,
  CHUNK_COUNT_FLOATS,
  DNA_ENDS_FLOATS,
  FULL_DETAIL_NM_FLOATS,
  GROWTH_CAP_FLOATS,
  KINDS_FLOATS,
  REVEAL_FLOATS,
  SEEN_DEPTH_NM_FLOATS,
} from '../data/chromatinUniforms.constants';
import { buildRimKeep } from '../utils/buildRimKeep';
import { cameraFromClip } from '../utils/cameraFromClip';
import { chunksByOffset } from '../utils/chunksByOffset';
import { cutInCell } from '../utils/cutInCell';
import { listChromatinTiles } from '../utils/listChromatinTiles';
import { nucleosomeMeshIndices } from '../utils/nucleosomeMeshIndices';
import { planChromatinDraw } from '../utils/planChromatinDraw';
import { properCubeRotations } from '../utils/properCubeRotations';
import { writeChromatinTile } from '../utils/writeChromatinTile';

// item.wesl's CHUNK_ITEMS; a cube baked otherwise would draw the wrong items.
const SHADER_CHUNK_ITEMS = 64;
// Linkers fade out by twice the full-detail distance, where a chunk keeps a quarter: 2^4 of 64.
const LINKER_MIN_LEVEL = 4;
const TILE_FLOATS = CHROMATIN_TILE_BYTES / 4;
// One quad's two triangles over its four corners (item.wesl quadCorner); a draw's code is its base vertex.
const QUAD_INDICES = new Uint32Array([0, 1, 2, 0, 2, 3]);
const IDENTITY: AffineRows = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];

/** `placement` maps the cell's µm into the lit frame (null: the same frame), as the cell's own. */
export function createChromatinRenderer(
  device: GPUDevice,
  options: EyeRendererOptions,
  cube: ChromatinCube,
  mask: NucleusMask,
  lightLayout: GPUBindGroupLayout,
  placement: AffineRows | null,
): ChromatinRenderer {
  if (cube.chunkItems !== SHADER_CHUNK_ITEMS) {
    throw new Error(
      `createChromatinRenderer: ${cube.chunkItems} items a chunk, the shader reads 64`,
    );
  }
  const tiles = listChromatinTiles(mask, CHROMATIN_TILE_UM);
  const turns = properCubeRotations();
  const order = chunksByOffset(cube);
  const sortedOffsets = Float32Array.from(order, (c) => cube.chunks[8 * c + 3]!);
  const eyeFromCell = affineColumnMajor(placement ?? IDENTITY);
  const storage = (label: string, data: Float32Array | Uint32Array) => {
    const buffer = device.createBuffer({
      label,
      size: Math.max(16, data.byteLength),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const items = storage('chromatin-items', cube.items);
  const chunks = storage('chromatin-chunks', cube.chunks);
  const sparse = storage('chromatin-sparse', order);
  const tileFloats = new Float32Array(Math.max(1, tiles.turns.length) * TILE_FLOATS);
  const tileBuffer = storage('chromatin-tiles', tileFloats);
  let entryBuffer = storage('chromatin-entries', new Uint32Array(1 << 16));
  const indexBuffer = (label: string, data: Uint32Array): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const quadIndices = indexBuffer('chromatin-quad-indices', QUAD_INDICES);
  const meshIndexData = nucleosomeMeshIndices();
  const meshIndices = indexBuffer('chromatin-nucleosome-indices', meshIndexData);

  const frameFloats = new Float32Array(CHROMATIN_FRAME_BYTES / 4);
  frameFloats.set(cube.kinds, KINDS_FLOATS);
  frameFloats.set(cube.dnaEnds, DNA_ENDS_FLOATS);
  new Uint32Array(frameFloats.buffer)[CHUNK_COUNT_FLOATS] = cube.chunkCount;
  frameFloats[FULL_DETAIL_NM_FLOATS] = CHROMATIN_FULL_DETAIL_NM;
  frameFloats[GROWTH_CAP_FLOATS] = CHROMATIN_GROWTH_CAP_LEVELS;
  frameFloats[SEEN_DEPTH_NM_FLOATS] = CHROMATIN_SEEN_DEPTH_UM * 1000;
  frameFloats[REVEAL_FLOATS] = 1;
  const frameBuffer = device.createBuffer({
    label: 'chromatin-frame',
    size: CHROMATIN_FRAME_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(frameBuffer, 0, frameFloats);

  const [nx, ny, nz] = mask.dims;
  const volume = (label: string, data: Uint8Array): GPUTexture => {
    const texture = device.createTexture({
      label,
      size: [nx, ny, nz],
      dimension: '3d',
      format: 'r8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture }, data, { bytesPerRow: nx, rowsPerImage: ny }, [
      nx,
      ny,
      nz,
    ]);
    return texture;
  };
  const maskTexture = volume('chromatin-mask', mask.data);
  const rimTexture = volume('chromatin-rim-keep', buildRimKeep(mask));
  const maskSampler = device.createSampler({
    label: 'chromatin-mask-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const VERTEX = GPUShaderStage.VERTEX;
  const BOTH = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const readOnly = { type: 'read-only-storage' } as const;
  const layout = device.createBindGroupLayout({
    label: 'chromatin-layout',
    entries: [
      { binding: 0, visibility: VERTEX, buffer: {} },
      { binding: 1, visibility: BOTH, buffer: readOnly },
      { binding: 2, visibility: VERTEX, buffer: readOnly },
      { binding: 3, visibility: VERTEX, buffer: readOnly },
      { binding: 4, visibility: VERTEX, buffer: readOnly },
      { binding: 5, visibility: VERTEX, buffer: readOnly },
      { binding: 6, visibility: BOTH, texture: { viewDimension: '3d' } },
      { binding: 7, visibility: BOTH, sampler: {} },
      { binding: 8, visibility: VERTEX, texture: { viewDimension: '3d' } },
    ],
  });
  const groupOf = (): GPUBindGroup =>
    device.createBindGroup({
      label: 'chromatin-group',
      layout,
      entries: [
        { binding: 0, resource: { buffer: frameBuffer } },
        { binding: 1, resource: { buffer: tileBuffer } },
        { binding: 2, resource: { buffer: entryBuffer } },
        { binding: 3, resource: { buffer: items } },
        { binding: 4, resource: { buffer: chunks } },
        { binding: 5, resource: { buffer: sparse } },
        { binding: 6, resource: maskTexture.createView({ dimension: '3d' }) },
        { binding: 7, resource: maskSampler },
        { binding: 8, resource: rimTexture.createView({ dimension: '3d' }) },
      ],
    });
  let group = groupOf();

  const pipelineLayout = device.createPipelineLayout({
    label: 'chromatin-pipeline-layout',
    bindGroupLayouts: [lightLayout, layout],
  });
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'chromatin-vertex');
  const fragmentModule = createShaderModuleWithDevLog(device, fragmentCode, 'chromatin-fragment');
  const [mr, mg, mb] = hexToLinearRgb(CHROMATIN_MACHINE_COLOUR);
  const [dr, dg, db] = hexToLinearRgb(CHROMATIN_DNA_COLOUR);
  const [wr, wg, wb] = hexToLinearRgb(CHROMATIN_WALL_COLOUR);
  // An override: a swatch change rebuilds the two pipelines, a still one costs a compare.
  let colour: `#${string}` = CHROMATIN_COLOUR;
  const pipelineFor = (stage: 'Bead' | 'Nucleosome' | 'Linker'): GPURenderPipeline => {
    const [r, g, b] = hexToLinearRgb(colour);
    return device.createRenderPipeline({
      label: `chromatin-${stage}`,
      layout: pipelineLayout,
      vertex: { module: vertexModule, entryPoint: `vs${stage}` },
      fragment: {
        module: fragmentModule,
        entryPoint: `fs${stage}`,
        constants: {
          CHROMATIN_R: r,
          CHROMATIN_G: g,
          CHROMATIN_B: b,
          DNA_R: dr,
          DNA_G: dg,
          DNA_B: db,
          WALL_R: wr,
          WALL_G: wg,
          WALL_B: wb,
          FOG_LENGTH_NM: CHROMATIN_FOG_LENGTH_NM,
          SEEN_DEPTH_NM: CHROMATIN_SEEN_DEPTH_UM * 1000,
          ...(stage === 'Bead' && { MACHINE_R: mr, MACHINE_G: mg, MACHINE_B: mb }),
        },
        targets: [{ format: options.colorFormat }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: options.depthFormat,
        depthWriteEnabled: true,
        depthCompare: resolveDepthCompare('nearer', options.reversedZ),
      },
      multisample: { count: options.sampleCount },
    });
  };
  let bead = pipelineFor('Bead');
  let nucleosome = pipelineFor('Nucleosome');
  let linker = pipelineFor('Linker');

  /** Plans the frame and writes its tiles and entries to the GPU. */
  const planAndUpload = (
    clipFromCell: Float32Array,
    clipPlane: CellDrawFlags['clipPlane'],
  ): ChromatinPlan => {
    const camera = cameraFromClip(clipFromCell);
    const planes = frustumPlanesFromViewProj(clipFromCell);
    const cut = cutInCell(clipPlane, placement);
    const plan = planChromatinDraw(cube, sortedOffsets, tiles, turns, mask, camera, planes, cut);
    if (plan.draws.length === 0) return plan;
    plan.tileOfSlot.forEach((t, slot) => {
      const centre = [0, 1, 2].map(
        (a) => (tiles.corners[3 * t + a]! + 0.5) * CHROMATIN_TILE_UM,
      ) as [number, number, number];
      const turn = turns[tiles.turns[t]!]!;
      writeChromatinTile(
        tileFloats,
        slot * TILE_FLOATS,
        clipFromCell,
        eyeFromCell,
        mask,
        centre,
        turn,
        camera,
        plan.emptyUmOfSlot[slot]!,
      );
    });
    device.queue.writeBuffer(tileBuffer, 0, tileFloats, 0, plan.tileOfSlot.length * TILE_FLOATS);
    if (plan.entries.byteLength > entryBuffer.size) {
      entryBuffer.destroy();
      entryBuffer = storage(
        'chromatin-entries',
        new Uint32Array(2 ** Math.ceil(Math.log2(plan.entries.length))),
      );
      group = groupOf();
    }
    device.queue.writeBuffer(entryBuffer, 0, plan.entries);
    return plan;
  };
  // The plan is a function of the matrix and the cut alone: a still frame reuses it and its uploads.
  const lastClip = new Float32Array(16).fill(NaN);
  const lastPlane = [NaN, NaN, NaN, NaN];
  let plan: ChromatinPlan = {
    tileOfSlot: [],
    emptyUmOfSlot: [],
    nearDraw: null,
    entries: new Uint32Array(0),
    draws: [],
  };

  return {
    draw(pass, clipFromCell, clipPlane, nextColour, reveal) {
      if (Math.fround(reveal) !== frameFloats[REVEAL_FLOATS]) {
        frameFloats[REVEAL_FLOATS] = reveal;
        device.queue.writeBuffer(frameBuffer, REVEAL_FLOATS * 4, frameFloats, REVEAL_FLOATS, 1);
      }
      if (nextColour !== colour) {
        colour = nextColour;
        bead = pipelineFor('Bead');
        nucleosome = pipelineFor('Nucleosome');
        linker = pipelineFor('Linker');
      }
      const still =
        lastClip.every((v, i) => v === clipFromCell[i]) &&
        lastPlane.every((v, i) => v === clipPlane[i]);
      if (!still) {
        plan = planAndUpload(clipFromCell, clipPlane);
        lastClip.set(clipFromCell);
        lastPlane.splice(0, 4, ...clipPlane);
      }
      if (plan.draws.length === 0) return;
      pass.setBindGroup(1, group);
      // The nucleosome meshes first: they are the nearest, and hide what lies behind them.
      if (plan.nearDraw !== null) {
        pass.setIndexBuffer(meshIndices, 'uint32');
        pass.setPipeline(nucleosome);
        const { instanceCount, firstInstance } = plan.nearDraw;
        pass.drawIndexed(meshIndexData.length, instanceCount, 0, 0, firstInstance);
      }
      pass.setIndexBuffer(quadIndices, 'uint32');
      pass.setPipeline(bead);
      for (const { baseVertex, firstInstance, instanceCount } of plan.draws) {
        pass.drawIndexed(QUAD_INDICES.length, instanceCount, 0, baseVertex, firstInstance);
      }
      pass.setPipeline(linker);
      for (const { baseVertex, firstInstance, instanceCount } of plan.draws) {
        const code = baseVertex / CHROMATIN_CORNERS;
        if (code < LINKER_MIN_LEVEL || code >= CHROMATIN_WHOLE_TILE_FIRST) continue;
        pass.drawIndexed(QUAD_INDICES.length, instanceCount, 0, baseVertex, firstInstance);
      }
    },
    destroy() {
      for (const buffer of [
        items,
        chunks,
        sparse,
        tileBuffer,
        entryBuffer,
        frameBuffer,
        quadIndices,
        meshIndices,
      ]) {
        buffer.destroy();
      }
      maskTexture.destroy();
      rimTexture.destroy();
    },
  };
}
