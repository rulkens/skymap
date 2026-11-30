/**
 * createCellRenderer — a baked cell file (the chain in the eye):
 * its parts under the eye's light and tissue shading, in the bench's scene pass. Group 0 is the
 * eye's light layout (`writeCellUniforms`, the environment cube); group 1 places the µm mesh
 * (retinalCells/cell/io.wesl); group 2 is the draw's CELL_PALETTE slot, written when a colour changes.
 * One pipeline per look, face and surface pattern. Opaque parts draw both faces (a cut shows their
 * sections); the membrane's film last, blended, unwritten, back faces first. The chromatin
 * (`setChromatin`) draws between the two, the envelope's film over it; the neighbours
 * (`setNeighbours`), rim-only ghosts, before the file's other films. Each mesh carries a tone
 * attribute worked out here (`cellVertexTone`).
 */
import vertexCode from '../../../../services/gpu/shaders/retinalCells/cell/vertex.wesl?static';
import tissueFragmentCode from '../../../../services/gpu/shaders/retinalCells/cell/tissueFragment.wesl?static';
import membraneFragmentCode from '../../../../services/gpu/shaders/retinalCells/cell/membraneFragment.wesl?static';
import ghostFragmentCode from '../../../../services/gpu/shaders/retinalCells/cell/ghostFragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import type { EyeEnvironment } from '../../../../@types/eye/EyeEnvironment';
import type { EyeMeshPart } from '../../../../@types/eye/EyeMeshPart';
import type { EyeRendererOptions } from '../../../../@types/eye/EyeRendererOptions';
import { EYE_UNIFORMS_BYTES } from '../../../../data/eye/eyeUniformsLayout.constants';
import { uploadEnvironmentCube } from '../../../../utils/eye/uploadEnvironmentCube';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../services/gpu/lib/blendStates';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { hexToLinearRgb } from '../../../../utils/color/hexToLinearRgb';
import type { AffineRows } from '../@types/AffineRows';
import type { CellColourId } from '../@types/CellColourId';
import type { CellGeometry } from '../@types/CellGeometry';
import type { CellPart } from '../@types/CellPart';
import type { CellRenderer } from '../@types/CellRenderer';
import type { ChromatinRenderer } from '../../chromatin/@types/ChromatinRenderer';
import { CHROMATIN_MASK_VOXEL_UM } from '../../chromatin/data/chromatinLod.constants';
import { CHROMATIN_WALL_COLOUR } from '../../chromatin/data/chromatinLook.constants';
import { createChromatinRenderer } from '../../chromatin/render/createChromatinRenderer';
import { buildNucleusMask } from '../../chromatin/utils/buildNucleusMask';
import {
  FAR_NEIGHBOUR_COLOURS,
  FAR_NEIGHBOUR_FAINTNESS,
} from '../../neighbours/data/neighbourParts.constants';
import { CELL_PALETTE } from '../data/cellPalette.constant';
import { CELL_PLACEMENT_BYTES, CLIP_FROM_CELL_FLOATS } from '../data/cellUniforms.constants';
import { CELL_SURFACE_CODES } from '../data/cellSurfaceCodes.constant';
import { TONE_BYTES_PER_VERTEX } from '../../tone/data/cellTone.constants';
import { cellVertexTone } from '../../tone/utils/cellVertexTone';
import { writeCellPlacement } from '../utils/writeCellPlacement';
import { writeCellUniforms } from '../utils/writeCellUniforms';

const VEC3_BYTES = 12;
const NO_SYNAPSES = new Float32Array(0);
// The eye's bindings the light reads: its uniforms, the environment cube and its sampler.
const UNIFORMS_BINDING = 0;
const ENV_CUBE_BINDING = 5;
const ENV_SAMPLER_BINDING = 6;
// The palette's slots: one per CELL_PALETTE colour, the chromatin's inner wall (no swatch), then
// one per FAR_NEIGHBOUR_COLOURS colour at FAR_NEIGHBOUR_FAINTNESS.
const PALETTE_IDS = Object.keys(CELL_PALETTE) as CellColourId[];
const WALL_SLOT = PALETTE_IDS.length;
const FAINT_SLOT = WALL_SLOT + 1;
const LAST_SLOT = FAINT_SLOT + FAR_NEIGHBOUR_COLOURS.length - 1;
const COLOUR_BYTES = 16;
// k × the fragment + (1 − k) × what is drawn, k the pass's blend constant: the solid envelope's
// share while the chromatin comes in.
const CROSSFADE: GPUBlendComponent = { srcFactor: 'constant', dstFactor: 'one-minus-constant' };
const CROSSFADE_BLEND: GPUBlendState = { color: CROSSFADE, alpha: CROSSFADE };

/** `placement` maps the file's µm into the frame its view and light are in; null, the same frame.
 * `synapses` are the annotated contact points (xyz µm) the parts that carry synapses patch. */
export function createCellRenderer(
  device: GPUDevice,
  options: EyeRendererOptions,
  geometry: CellGeometry,
  parts: readonly CellPart[],
  placement: AffineRows | null,
  synapses: Float32Array = NO_SYNAPSES,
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
    // The fragment turns the µm point's derivatives into the lit frame by its rotation.
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: {},
      },
    ],
  });
  const paintLayout = device.createBindGroupLayout({
    label: 'cell-paint-layout',
    entries: [
      {
        binding: 0,
        // The vertex stage tones the colour, the fragment stages read it toned.
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { hasDynamicOffset: true, minBindingSize: COLOUR_BYTES },
      },
    ],
  });
  const layout = device.createPipelineLayout({
    label: 'cell-pipeline-layout',
    bindGroupLayouts: [bindGroupLayout, placementLayout, paintLayout],
  });
  // The palette: slot i at i * stride, linear rgb. A colour is written when it differs from the
  // one last written (`paint`), so a still palette costs a compare per colour a frame.
  const slotOf = (id: CellColourId): number => PALETTE_IDS.indexOf(id);
  const stride = device.limits.minUniformBufferOffsetAlignment;
  const paintBuffer = device.createBuffer({
    label: 'cell-paint',
    size: stride * LAST_SLOT + COLOUR_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const paintGroup = device.createBindGroup({
    label: 'cell-paint-group',
    layout: paintLayout,
    entries: [{ binding: 0, resource: { buffer: paintBuffer, size: COLOUR_BYTES } }],
  });
  const written: (string | undefined)[] = [];
  const paint = (slot: number, colour: `#${string}`, scale = 1): void => {
    if (written[slot] === colour) return;
    written[slot] = colour;
    const linear = hexToLinearRgb(colour).map((channel) => channel * scale);
    device.queue.writeBuffer(paintBuffer, slot * stride, new Float32Array(linear));
  };
  paint(WALL_SLOT, CHROMATIN_WALL_COLOUR);
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'cell-vertex');
  const tissueModule = createShaderModuleWithDevLog(device, tissueFragmentCode, 'cell-tissue');
  const membraneModule = createShaderModuleWithDevLog(
    device,
    membraneFragmentCode,
    'cell-membrane',
  );
  const ghostModule = createShaderModuleWithDevLog(device, ghostFragmentCode, 'cell-ghost');
  // A film draws blended and unwritten, as the membrane's own or a ghost's; a fade is the tissue
  // weighed by the pass's blend constant over what is drawn, unwritten, its faces level with the
  // inner wall's passing. Built once per look, face and surface, shared by every part drawn so: the
  // colour is the draw's slot, not the pipeline's.
  const modules = {
    tissue: tissueModule,
    membrane: membraneModule,
    ghost: ghostModule,
    fade: tissueModule,
  };
  const pipelines = new Map<string, GPURenderPipeline>();
  const pipelineFor = (
    look: keyof typeof modules,
    cullMode: GPUCullMode,
    surface?: CellPart['surface'],
  ): GPURenderPipeline => {
    const label = `cell-${look}-${cullMode}${surface === undefined ? '' : `-${surface}`}`;
    const blend = look === 'fade' ? CROSSFADE_BLEND : PREMULTIPLIED_OVER_BLEND;
    const built = pipelines.get(label);
    if (built !== undefined) return built;
    const pipeline = device.createRenderPipeline({
      label,
      layout,
      vertex: {
        module: vertexModule,
        entryPoint: 'vs',
        buffers: [
          ...[0, 1].map((location) => ({
            arrayStride: VEC3_BYTES,
            attributes: [{ shaderLocation: location, offset: 0, format: 'float32x3' as const }],
          })),
          {
            arrayStride: TONE_BYTES_PER_VERTEX,
            attributes: [{ shaderLocation: 2, offset: 0, format: 'snorm8x4' as const }],
          },
        ],
      },
      fragment: {
        module: modules[look],
        entryPoint: 'fs',
        ...(surface !== undefined && { constants: { SURFACE: CELL_SURFACE_CODES[surface] } }),
        targets: [{ format: options.colorFormat, ...(look !== 'tissue' && { blend }) }],
      },
      primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode },
      depthStencil: {
        format: options.depthFormat,
        depthWriteEnabled: look === 'tissue',
        depthCompare: resolveDepthCompare(
          look === 'fade' ? 'nearer-or-equal' : 'nearer',
          options.reversedZ,
        ),
      },
      multisample: { count: options.sampleCount },
    });
    pipelines.set(label, pipeline);
    return pipeline;
  };
  const upload = (
    label: string,
    data: Float32Array | Uint32Array | Int8Array,
    usage: number,
  ): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const meshOf = (label: string, part: EyeMeshPart, look: Pick<CellPart, 'tone' | 'synapses'>) => ({
    positions: upload(`${label}-positions`, part.positions, GPUBufferUsage.VERTEX),
    normals: upload(`${label}-normals`, part.normals, GPUBufferUsage.VERTEX),
    tones: upload(`${label}-tones`, cellVertexTone(part, look, synapses), GPUBufferUsage.VERTEX),
    indices: upload(`${label}-indices`, part.indices, GPUBufferUsage.INDEX),
    indexCount: part.indices.length,
  });
  const drawMesh = (
    pass: GPURenderPassEncoder,
    mesh: ReturnType<typeof meshOf>,
    pipeline: GPURenderPipeline,
    slot: number,
  ): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(2, paintGroup, [slot * stride]);
    pass.setVertexBuffer(0, mesh.positions);
    pass.setVertexBuffer(1, mesh.normals);
    pass.setVertexBuffer(2, mesh.tones);
    pass.setIndexBuffer(mesh.indices, 'uint32');
    pass.drawIndexed(mesh.indexCount);
  };
  // The film's back faces, then its front faces; the opaque parts once, both faces. While the
  // chromatin shows (`when` 'filled'), the envelope is instead its inner wall, opaque in the
  // chromatin's colour, and a film over its front faces; while it comes in ('filling') the solid
  // envelope fades over that, back faces then front, as it would draw opaque. Stages: the opaque,
  // then the envelope's films, under every other film as it lies inside them.
  const draws = parts
    .flatMap((part) => {
      const source = geometry[part.id];
      if (source === undefined) return [];
      const mesh = meshOf(`cell-${part.node}`, source, part);
      const film = part.look === 'film';
      const passes: GPUCullMode[] = film ? ['front', 'back'] : ['none'];
      const envelope = part.chromatin === 'envelope';
      const slot = slotOf(part.colour);
      const usual = passes.map((cullMode) => ({
        id: part.id,
        stage: film ? 2 : 0,
        mesh,
        pipeline: pipelineFor(film ? 'membrane' : 'tissue', cullMode, part.surface),
        slot,
        when: envelope ? ('empty' as const) : ('always' as const),
      }));
      if (!envelope) return usual;
      const filled = { ...usual[0]!, when: 'filled' as const };
      const filling = { ...usual[0]!, stage: 1, when: 'filling' as const };
      return [
        ...usual,
        { ...filled, pipeline: pipelineFor('tissue', 'front'), slot: WALL_SLOT },
        { ...filled, stage: 1, pipeline: pipelineFor('membrane', 'back') },
        { ...filling, pipeline: pipelineFor('fade', 'front', part.surface) },
        { ...filling, pipeline: pipelineFor('fade', 'back', part.surface) },
      ];
    })
    .sort((a, b) => a.stage - b.stage);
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
  // The neighbours' ghosts, each part's back faces then its front faces (`setNeighbours`).
  let neighbours: {
    mesh: ReturnType<typeof meshOf>;
    pipeline: GPURenderPipeline;
    slot: number;
  }[] = [];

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
      PALETTE_IDS.forEach((id, slot) => paint(slot, flags.colours[id]));
      FAR_NEIGHBOUR_COLOURS.forEach((id, k) =>
        paint(FAINT_SLOT + k, flags.colours[id], FAR_NEIGHBOUR_FAINTNESS),
      );
      pass.setBindGroup(0, bindGroup);
      const filled = flags.chromatin;
      const shownAt = {
        always: true,
        empty: filled === 0,
        filled: filled > 0,
        filling: filled > 0 && filled < 1,
      };
      if (shownAt.filling) {
        const solid = 1 - filled;
        pass.setBlendConstant([solid, solid, solid, solid]);
      }
      // The opaque parts, the chromatin, the envelope's films, then the films over them all, the
      // neighbours' first. At 0 the chromatin is not planned at all.
      for (const stage of [0, 1, 2]) {
        if (stage === 1 && filled > 0 && chromatin !== null) {
          chromatin.draw(
            pass,
            clipFromCell,
            flags.clipPlane,
            flags.colours.chromatinColour,
            filled,
          );
        }
        pass.setBindGroup(1, placementGroup);
        if (stage === 2 && flags.neighbours) {
          for (const { mesh, pipeline, slot } of neighbours) drawMesh(pass, mesh, pipeline, slot);
        }
        for (const draw of draws) {
          if (draw.stage !== stage || !flags.parts[draw.id] || !shownAt[draw.when]) continue;
          drawMesh(pass, draw.mesh, draw.pipeline, draw.slot);
        }
      }
    },
    setNeighbours(geometry, parts) {
      if (neighbours.length > 0) return;
      neighbours = parts.flatMap((part) => {
        const source = geometry[part.id];
        if (source === undefined) return [];
        const mesh = meshOf(`cell-${part.node}`, source, part);
        return (['front', 'back'] as const).map((cullMode) => ({
          mesh,
          pipeline: pipelineFor('ghost', cullMode),
          slot: part.far
            ? FAINT_SLOT + FAR_NEIGHBOUR_COLOURS.indexOf(part.colour)
            : slotOf(part.colour),
        }));
      });
    },
    setChromatin(cube) {
      const envelope = envelopePart && geometry[envelopePart.id];
      if (chromatin !== null || envelope === undefined) return;
      const hole = excludedPart && geometry[excludedPart.id];
      const mask = buildNucleusMask(envelope, hole, CHROMATIN_MASK_VOXEL_UM);
      chromatin = createChromatinRenderer(device, options, cube, mask, bindGroupLayout, placement);
    },
    destroy() {
      chromatin?.destroy();
      for (const mesh of new Set([...draws, ...neighbours].map((draw) => draw.mesh))) {
        mesh.positions.destroy();
        mesh.normals.destroy();
        mesh.tones.destroy();
        mesh.indices.destroy();
      }
      uniformBuffer.destroy();
      placementBuffer.destroy();
      paintBuffer.destroy();
      placeholderCube.destroy();
      environmentTexture?.destroy();
    },
  };
}
