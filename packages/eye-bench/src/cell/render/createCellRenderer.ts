/**
 * createCellRenderer — a baked cell file (the cell scene's ganglion cell, or the chain in the eye,
 * packages/eye-bench/README.md): its parts under the eye's light and tissue shading, into the
 * bench's scene pass. Group 0 is the eye's layout for what the light reads (its uniform struct,
 * filled by `writeCellUniforms`, and the environment cube); group 1 places the cell's µm mesh
 * (eyeBench/cell/io.wesl). One pipeline per part, its colour an override. The opaque parts draw
 * both faces (a cut shows their sections); the membrane's film draws last, blended, unwritten,
 * back faces before front. With Chromatin on, the chromatin (`setChromatin`) draws between the two;
 * with Neighbours on, the neighbour cells (`setNeighbours`) are quieter films before the file's own.
 */
import vertexCode from '../../../../../src/services/gpu/shaders/eyeBench/cell/vertex.wesl?static';
import tissueFragmentCode from '../../../../../src/services/gpu/shaders/eyeBench/cell/tissueFragment.wesl?static';
import membraneFragmentCode from '../../../../../src/services/gpu/shaders/eyeBench/cell/membraneFragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../shared/src/services/gpu/shaderCompileLogger';
import type { EyeEnvironment } from '../../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import { uploadEnvironmentCube } from '../../../../../src/layers/eye/globe/utils/light/uploadEnvironmentCube';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../../src/services/gpu/lib/blendStates';
import { hexToLinearRgb } from '../../../../../src/utils/color/hexToLinearRgb';
import type { AffineRows } from '../../../@types/cell/AffineRows';
import type { CellGeometry } from '../../../@types/cell/CellGeometry';
import type { CellPart } from '../../../@types/cell/CellPart';
import type { CellRenderer } from '../../../@types/cell/CellRenderer';
import type { ChromatinRenderer } from '../../../@types/chromatin/ChromatinRenderer';
import { NEIGHBOUR_LOOK } from '../data/neighbourParts.constants';
import { CHROMATIN_MASK_VOXEL_UM } from '../../chromatin/data/chromatinLod.constants';
import { CHROMATIN_WALL_COLOUR } from '../../chromatin/data/chromatinLook.constants';
import type { NeighbourLook } from '../../../@types/cell/NeighbourLook';
import { createChromatinRenderer } from '../../chromatin/render/createChromatinRenderer';
import { buildNucleusMask } from '../../chromatin/utils/buildNucleusMask';
import {
  BENCH_DEPTH_FORMAT,
  BENCH_SAMPLE_COUNT,
  BENCH_SCENE_FORMAT,
} from '../../data/eyeBench.constants';
import {
  CELL_PLACEMENT_BYTES,
  CLIP_FROM_CELL_FLOATS,
  EYE_UNIFORMS_BYTES,
} from '../data/cellUniforms.constants';
import { writeCellPlacement } from '../utils/writeCellPlacement';
import { writeCellUniforms } from '../utils/writeCellUniforms';

const VEC3_BYTES = 12;
// The eye's bindings the light reads: its uniforms, the environment cube and its sampler.
const UNIFORMS_BINDING = 0;
const ENV_CUBE_BINDING = 5;
const ENV_SAMPLER_BINDING = 6;

/** `placement` maps the file's µm into the frame its view and light are in; null, the same frame. */
export function createCellRenderer(
  device: GPUDevice,
  geometry: CellGeometry,
  parts: readonly CellPart[],
  placement: AffineRows | null,
): CellRenderer {
  const bindGroupLayout = device.createBindGroupLayout({
    label: 'cell-bind-group-layout',
    entries: [
      {
        binding: UNIFORMS_BINDING,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {},
      },
      {
        binding: ENV_CUBE_BINDING,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { viewDimension: 'cube' },
      },
      { binding: ENV_SAMPLER_BINDING, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const placementLayout = device.createBindGroupLayout({
    label: 'cell-placement-layout',
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }],
  });
  const layout = device.createPipelineLayout({
    label: 'cell-pipeline-layout',
    bindGroupLayouts: [bindGroupLayout, placementLayout],
  });
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'cell-vertex');
  const tissueModule = createShaderModuleWithDevLog(device, tissueFragmentCode, 'cell-tissue');
  const membraneModule = createShaderModuleWithDevLog(
    device,
    membraneFragmentCode,
    'cell-membrane',
  );
  // `look` quietens a film (the neighbours'); absent, the shader's own defaults.
  const pipelineFor = (
    label: string,
    colour: `#${string}`,
    film: boolean,
    cullMode: GPUCullMode,
    look?: NeighbourLook,
  ): GPURenderPipeline => {
    const [r, g, b] = hexToLinearRgb(colour);
    const quiet = look && {
      HEAD_ON_COVER: look.headOnCover,
      REFLECTION: look.reflection,
      RIM_POWER: look.rimPower,
    };
    return device.createRenderPipeline({
      label,
      layout,
      vertex: {
        module: vertexModule,
        entryPoint: 'vs',
        buffers: [0, 1].map((location) => ({
          arrayStride: VEC3_BYTES,
          attributes: [{ shaderLocation: location, offset: 0, format: 'float32x3' as const }],
        })),
      },
      fragment: {
        module: film ? membraneModule : tissueModule,
        entryPoint: 'fs',
        constants: { ALBEDO_R: r, ALBEDO_G: g, ALBEDO_B: b, ...quiet },
        targets: [{ format: BENCH_SCENE_FORMAT, ...(film && { blend: PREMULTIPLIED_OVER_BLEND }) }],
      },
      primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode },
      depthStencil: { format: BENCH_DEPTH_FORMAT, depthWriteEnabled: !film, depthCompare: 'less' },
      multisample: { count: BENCH_SAMPLE_COUNT },
    });
  };
  const upload = (label: string, data: Float32Array | Uint32Array, usage: number): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const meshOf = (label: string, part: EyeMeshPart) => ({
    positions: upload(`${label}-positions`, part.positions, GPUBufferUsage.VERTEX),
    normals: upload(`${label}-normals`, part.normals, GPUBufferUsage.VERTEX),
    indices: upload(`${label}-indices`, part.indices, GPUBufferUsage.INDEX),
    indexCount: part.indices.length,
  });
  const drawMesh = (
    pass: GPURenderPassEncoder,
    mesh: ReturnType<typeof meshOf>,
    pipeline: GPURenderPipeline,
  ): void => {
    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, mesh.positions);
    pass.setVertexBuffer(1, mesh.normals);
    pass.setIndexBuffer(mesh.indices, 'uint32');
    pass.drawIndexed(mesh.indexCount);
  };
  // The film's back faces, then its front faces; the opaque parts once, both faces. While the
  // chromatin shows (`whenChromatin` true), the envelope is instead its inner wall, opaque in the
  // chromatin's colour, and a film over its front faces.
  const draws = parts
    .flatMap((part) => {
      const source = geometry[part.id];
      if (source === undefined) return [];
      const mesh = meshOf(`cell-${part.node}`, source);
      const film = part.look === 'film';
      const passes: GPUCullMode[] = film ? ['front', 'back'] : ['none'];
      const envelope = part.chromatin === 'envelope';
      const usual = passes.map((cullMode) => ({
        id: part.id,
        film,
        mesh,
        pipeline: pipelineFor(`cell-${part.node}-${cullMode}`, part.colour, film, cullMode),
        whenChromatin: envelope ? false : null,
      }));
      if (!envelope) return usual;
      const label = `cell-${part.node}-chromatin`;
      return [
        ...usual,
        {
          ...usual[0]!,
          pipeline: pipelineFor(`${label}-wall`, CHROMATIN_WALL_COLOUR, false, 'front'),
          whenChromatin: true,
        },
        {
          ...usual[0]!,
          film: true,
          pipeline: pipelineFor(`${label}-film`, part.colour, true, 'back'),
          whenChromatin: true,
        },
      ];
    })
    .sort((a, b) => Number(a.film) - Number(b.film));
  const envelopePart = parts.find((part) => part.chromatin === 'envelope');
  const excludedPart = parts.find((part) => part.chromatin === 'excluded');

  const uniforms = new Float32Array(EYE_UNIFORMS_BYTES / Float32Array.BYTES_PER_ELEMENT);
  const uniformBuffer = device.createBuffer({
    label: 'cell-uniforms',
    size: EYE_UNIFORMS_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const sampler = device.createSampler({
    label: 'cell-environment-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const placeholderCube = uploadEnvironmentCube(device, 'cell-environment-placeholder', null);
  const bindGroupOf = (cube: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      label: 'cell-bind-group',
      layout: bindGroupLayout,
      entries: [
        { binding: UNIFORMS_BINDING, resource: { buffer: uniformBuffer } },
        { binding: ENV_CUBE_BINDING, resource: cube.createView({ dimension: 'cube' }) },
        { binding: ENV_SAMPLER_BINDING, resource: sampler },
      ],
    });
  let bindGroup = bindGroupOf(placeholderCube);
  const placementFloats = new Float32Array(CELL_PLACEMENT_BYTES / Float32Array.BYTES_PER_ELEMENT);
  writeCellPlacement(placementFloats, placement);
  const placementBuffer = device.createBuffer({
    label: 'cell-placement',
    size: CELL_PLACEMENT_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const placementGroup = device.createBindGroup({
    label: 'cell-placement-group',
    layout: placementLayout,
    entries: [{ binding: 0, resource: { buffer: placementBuffer } }],
  });
  let environment: EyeEnvironment | null = null;
  let environmentTexture: GPUTexture | null = null;
  let rotationRad = 0;
  let chromatin: ChromatinRenderer | null = null;
  // The neighbours' films, each part's back faces then its front faces (`setNeighbours`).
  let neighbours: { mesh: ReturnType<typeof meshOf>; pipeline: GPURenderPipeline }[] = [];

  return {
    setLight(next, nextRotationRad) {
      rotationRad = nextRotationRad;
      if (next === environment) return;
      environmentTexture?.destroy();
      environmentTexture =
        next === null ? null : uploadEnvironmentCube(device, 'cell-environment', next);
      bindGroup = bindGroupOf(environmentTexture ?? placeholderCube);
      environment = next;
    },
    draw(pass, view, flags, clipFromCell = view.viewProj) {
      writeCellUniforms(uniforms, view, environment, rotationRad, flags.clipPlane);
      device.queue.writeBuffer(uniformBuffer, 0, uniforms);
      placementFloats.set(clipFromCell, CLIP_FROM_CELL_FLOATS);
      device.queue.writeBuffer(placementBuffer, 0, placementFloats);
      pass.setBindGroup(0, bindGroup);
      // The opaque parts, the chromatin, then the films over both, the neighbours' first.
      for (const films of [false, true]) {
        if (films && flags.chromatin && chromatin !== null) {
          chromatin.draw(pass, clipFromCell, flags.clipPlane);
        }
        pass.setBindGroup(1, placementGroup);
        if (films && flags.neighbours) {
          for (const { mesh, pipeline } of neighbours) drawMesh(pass, mesh, pipeline);
        }
        for (const { id, film, mesh, pipeline, whenChromatin } of draws) {
          if (film !== films || !flags.parts[id]) continue;
          if (whenChromatin !== null && whenChromatin !== flags.chromatin) continue;
          drawMesh(pass, mesh, pipeline);
        }
      }
    },
    setNeighbours(geometry, parts) {
      if (neighbours.length > 0) return;
      neighbours = parts.flatMap((part) => {
        const source = geometry[part.id];
        if (source === undefined) return [];
        const mesh = meshOf(`cell-${part.node}`, source);
        return (['front', 'back'] as const).map((cullMode) => ({
          mesh,
          pipeline: pipelineFor(
            `cell-${part.node}-${cullMode}`,
            part.colour,
            true,
            cullMode,
            NEIGHBOUR_LOOK,
          ),
        }));
      });
    },
    setChromatin(cube) {
      const envelope = envelopePart && geometry[envelopePart.id];
      if (chromatin !== null || envelope === undefined) return;
      const hole = excludedPart && geometry[excludedPart.id];
      const mask = buildNucleusMask(envelope, hole, CHROMATIN_MASK_VOXEL_UM);
      chromatin = createChromatinRenderer(device, cube, mask, bindGroupLayout, placement);
    },
    destroy() {
      chromatin?.destroy();
      for (const mesh of new Set([...draws, ...neighbours].map((draw) => draw.mesh))) {
        mesh.positions.destroy();
        mesh.normals.destroy();
        mesh.indices.destroy();
      }
      uniformBuffer.destroy();
      placementBuffer.destroy();
      placeholderCube.destroy();
      environmentTexture?.destroy();
    },
  };
}
