/**
 * createBandBaker — the band-scale pattern baked on the GPU from a seed (`shaders/aurora/
 * bandBake/`): the band's flow from its vortices, and riding on it the fine fluid, which starts
 * as a shear layer along every line and carries a wide band of dye and the line points. A stage
 * is kept every so many steps: the lines' distance field, and the dye, which is the footprint
 * the march lights. One continuous run, the first stage after a short lead. One submit per
 * stage, each awaited, so
 * frames keep drawing between them; every scratch buffer lives for one bake. Nothing races and
 * nothing is random here, so one device gives one band per seed; another GPU may round
 * differently, and the fluid amplifies that into different eddies.
 */

import type { AuroraBand } from '../@types/AuroraBand';
import type { BandBakeBindings } from '../@types/BandBakeBindings';
import type { BandBaker } from '../@types/BandBaker';
import type { BandSolver } from '../@types/BandSolver';
import type { PressureLevel } from '../@types/PressureLevel';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import distanceCode from '../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';
import dyeReachCode from '../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';
import fineFluidCode from '../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';
import flowCode from '../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';
import footprintCode from '../../../../services/gpu/shaders/aurora/bandBake/fragmentFootprint.wesl?static';
import pressureCode from '../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';
import strokeCode from '../../../../services/gpu/shaders/aurora/bandBake/vertexFootprint.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import {
  BAND_CELL_KM,
  BAND_DYE_REACH_TEXELS,
  BAND_FINE_CELLS,
  BAND_FRAMES,
  BAND_HEIGHT_CELLS,
  BAND_REACH_KM,
  BAND_WIDTH_CELLS,
} from '../data/auroraBand.constants';

/** The shaders' `@workgroup_size`s. */
const WORKGROUP = 8;
const LINE_WORKGROUP = 64;
/** Smoothing passes on the way down a V-cycle, on the way up, and on its coarsest level. */
const PRE_SWEEPS = 2;
const POST_SWEEPS = 2;
const COARSEST_SWEEPS = 8;
/** V-cycles per solver step, and for a seeded flow, which starts further from divergence-free. */
const STEP_CYCLES = 2;
const SEED_CYCLES = 6;
/** The fine fluid's steps are small and many: one cycle each holds its eddies, at two thirds
 *  of the bake's time. */
const FINE_CYCLES = 1;
/** How wide the turn between the band shear's two sides is, cells. */
const SHEAR_CELLS = 12;
/** The same for the shear layer on a curtain line, fine cells: as thin as the grid holds, since
 *  the eddies that grow fastest are about fourteen of these across. */
const SHEET_SHEAR_CELLS = 1.5;
/** How far to either side of a line its shear reaches (a Gaussian's standard deviation), cells:
 *  a few of the eddies it rolls up into. */
const SHEET_REACH_CELLS = 4;
/** Within the wide band of dye a thin bright core, this wide (cells) and this share of a
 *  line's full brightness: what the fluid winds into filaments. */
const CORE_CELLS = 0.75;
const CORE_SHARE = 0.5;
/** The fine fluid runs this many stages' worth of steps before the first stage is kept, with
 *  the band's flow held still: the calmest stage already shows the sheets starting to roll,
 *  on lines the band has not yet folded. */
const LEAD_STAGES = 4;
/** `Flow` in `flow.wesl`: 32 bytes, then 32 vortices of 16. */
const FLOW_UNIFORM_BYTES = 544;

/** @param pleatKm the fine strip's periodic length: the labels are stored as a phase of it */
export function createBandBaker(device: GPUDevice, pleatKm: number): BandBaker {
  const modules = {
    flow: createShaderModuleWithDevLog(device, flowCode, 'aurora.bandBake.flow'),
    pressure: createShaderModuleWithDevLog(device, pressureCode, 'aurora.bandBake.pressure'),
    distance: createShaderModuleWithDevLog(device, distanceCode, 'aurora.bandBake.distance'),
    fine: createShaderModuleWithDevLog(device, fineFluidCode, 'aurora.bandBake.fineFluid'),
    reach: createShaderModuleWithDevLog(device, dyeReachCode, 'aurora.bandBake.dyeReach'),
  };
  const compute = (module: GPUShaderModule, entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `aurora-band-${entryPoint}`,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  const seedFlow = compute(modules.flow, 'seedFlow');
  const advectFlow = compute(modules.flow, 'advectFlow');
  const divergenceOf = compute(modules.flow, 'divergenceOf');
  const projectFlow = compute(modules.flow, 'projectFlow');
  const spreadFlow = compute(modules.flow, 'spreadFlow');
  const smoothPressure = compute(modules.pressure, 'smoothPressure');
  const restrictResidual = compute(modules.pressure, 'restrictResidual');
  const prolongCorrection = compute(modules.pressure, 'prolongCorrection');
  const seedNearest = compute(modules.distance, 'seedNearest');
  const floodNearest = compute(modules.distance, 'floodNearest');
  const measureLines = compute(modules.distance, 'measureLines');
  const seedDye = compute(modules.fine, 'seedDye');
  const seedShear = compute(modules.fine, 'seedShear');
  const carrierOf = compute(modules.fine, 'carrierOf');
  const carryVelocity = compute(modules.fine, 'carryVelocity');
  const returnVelocity = compute(modules.fine, 'returnVelocity');
  const correctVelocity = compute(modules.fine, 'correctVelocity');
  const carryDye = compute(modules.fine, 'carryDye');
  const returnDye = compute(modules.fine, 'returnDye');
  const correctDye = compute(modules.fine, 'correctDye');
  const advectPoints = compute(modules.fine, 'advectPoints');
  const keepStage = compute(modules.fine, 'keepStage');
  const seedReach = compute(modules.reach, 'seedReach');
  const floodReach = compute(modules.reach, 'floodReach');
  const writeStage = compute(modules.reach, 'writeStage');
  const strokes = device.createRenderPipeline({
    label: 'aurora-band-strokes',
    layout: 'auto',
    vertex: {
      module: createShaderModuleWithDevLog(device, strokeCode, 'aurora.bandBake.vertexFootprint'),
      entryPoint: 'vs',
    },
    fragment: {
      module: createShaderModuleWithDevLog(
        device,
        footprintCode,
        'aurora.bandBake.fragmentFootprint',
      ),
      entryPoint: 'fs',
      targets: [{ format: 'r16float', blend: ADDITIVE_BLEND }],
    },
  });
  const tileSampler = device.createSampler({
    label: 'aurora-band-tile-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'repeat',
  });

  return async (seed) => {
    const width = BAND_WIDTH_CELLS;
    const height = BAND_HEIGHT_CELLS;
    const size = [width, height] as const;
    const fineSize = [width * BAND_FINE_CELLS, height * BAND_FINE_CELLS] as const;
    const fineCells = fineSize[0] * fineSize[1];
    const pointCount = seed.points.length / 2;
    const scratch: { destroy(): void }[] = [];
    const STORAGE = GPUBufferUsage.STORAGE;
    const buffer = (label: string, size: number, usage = STORAGE, keep = false): GPUBuffer => {
      const made = device.createBuffer({ label: `aurora-band-${label}`, size, usage });
      if (!keep) scratch.push(made);
      return made;
    };
    const uniform = (label: string, data: ArrayBuffer): GPUBuffer => {
      const made = buffer(label, data.byteLength, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
      device.queue.writeBuffer(made, 0, data);
      return made;
    };
    const pair = (label: string, size: number, usage = STORAGE): [GPUBuffer, GPUBuffer] => [
      buffer(`${label}-a`, size, usage),
      buffer(`${label}-b`, size, usage),
    ];

    // One grid's flow uniform, pressure levels and velocity pair; the fine one has no vortices.
    const solver = (name: string, [across, rows]: readonly [number, number]): BandSolver => {
      const flowData = new ArrayBuffer(FLOW_UNIFORM_BYTES);
      new Uint32Array(flowData, 0, 3).set([
        across,
        rows,
        name === 'band' ? seed.vortices.length / 4 : 0,
      ]);
      new Float32Array(flowData, 12, 2).set([seed.shearSpeed, SHEAR_CELLS]);
      if (name === 'band') new Float32Array(flowData, 32).set(seed.vortices);
      const levels: PressureLevel[] = [];
      for (let [cols, lines] = [across, rows]; lines >= 1; cols /= 2, lines /= 2) {
        const index = levels.length;
        levels.push({
          size: [cols, lines],
          uniform: uniform(`${name}-level-${index}`, new Uint32Array([cols, lines]).buffer),
          cells: pair(`${name}-level-${index}`, cols * lines * 8),
        });
      }
      return {
        size: [across, rows],
        flow: uniform(`${name}-flow`, flowData),
        levels,
        current: levels.map(() => 0),
        velocity: pair(`${name}-velocity`, across * rows * 8),
      };
    };
    const band = solver('band', size);
    const fine = solver('fine', fineSize);

    const points = pair(
      'points',
      pointCount * 8,
      STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    );
    device.queue.writeBuffer(points[0], 0, seed.points);
    const lineAttributes = buffer(
      'line-attributes',
      seed.attributes.byteLength,
      STORAGE | GPUBufferUsage.COPY_DST,
      true,
    );
    device.queue.writeBuffer(lineAttributes, 0, seed.attributes);
    const linePoints = buffer(
      'line-points',
      BAND_FRAMES * pointCount * 8,
      STORAGE | GPUBufferUsage.COPY_DST,
      true,
    );

    const seeds = buffer('seeds', width * height * 4, STORAGE | GPUBufferUsage.COPY_DST);
    const nearest = pair('nearest', width * height * 4);
    const reachCells = BAND_REACH_KM / BAND_CELL_KM;
    // `Grid` in `distance.wesl`; `index` is a flood's jump or the stage written.
    const grid = (label: string, index: number): GPUBuffer => {
      const data = new ArrayBuffer(24);
      new Uint32Array(data, 0, 3).set([width, height, index]);
      new Float32Array(data, 12, 3).set([reachCells, BAND_CELL_KM, pleatKm]);
      return uniform(label, data);
    };
    const jumpsOver = (reach: number): number[] => {
      const jumps: number[] = [];
      for (let jump = 2 ** Math.ceil(Math.log2(reach)); jump >= 1; jump /= 2) jumps.push(jump);
      // One more pass at 1 removes almost all of a jump flood's stray cells.
      return [...jumps, 1];
    };
    const jumpGrids = jumpsOver(reachCells).map((jump, index) => grid(`jump-${index}`, jump));

    // The fine fluid runs when it has steps; with none the dye still rides the band's flow.
    const fluid = seed.fluidSteps > 0;
    const stepsPerStage = fluid ? seed.fluidSteps : seed.stepsPerStage;
    // `Fine` in `fineFluid.wesl`; `bandPace` is the band's steps per fine step.
    const fineBlock = (label: string, bandPace: number): GPUBuffer => {
      const fineData = new ArrayBuffer(48);
      new Uint32Array(fineData, 0, 2).set(fineSize);
      new Float32Array(fineData, 8, 5).set([
        BAND_FINE_CELLS,
        bandPace,
        seed.fluidShear,
        SHEET_SHEAR_CELLS,
        seed.fluidPerturbation,
      ]);
      new Uint32Array(fineData, 28, 1).set([seed.seed]);
      new Float32Array(fineData, 32, 2).set([BAND_CELL_KM / BAND_FINE_CELLS, 0.5 / BAND_FRAMES]);
      return uniform(label, fineData);
    };
    const riding = fineBlock('fine', seed.stepsPerStage / stepsPerStage);
    const leading = fineBlock('fine-lead', 0);
    let fineUniform = leading;
    const keptStages = Array.from({ length: BAND_FRAMES }, (_, stage) =>
      uniform(`kept-${stage}`, new Uint32Array([stage, 0, 0, 0]).buffer),
    );
    const carrier = buffer('carrier', fineCells * 8);
    const background = buffer('background', fineCells * 8);
    // A fine step's velocity carried on, carried back, and corrected.
    const flows = [
      fine.velocity[1],
      buffer('returned', fineCells * 8),
      buffer('fixed', fineCells * 8),
    ] as const;
    const dyes = [0, 1, 2, 3].map((index) => buffer(`dye-${index}`, fineCells * 4));
    const snapshots = buffer('snapshots', BAND_FRAMES * fineCells * 4);
    const reached = pair('reached', fineCells * 4);
    const reachUniform = uniform('reach', new Uint32Array([...fineSize, BAND_FRAMES, 0]).buffer);
    const floods = jumpsOver(BAND_DYE_REACH_TEXELS).map((jump, index) =>
      uniform(`flood-${index}`, new Int32Array([jump, 0, 0, 0]).buffer),
    );
    // `Raster` in `bandBake/io.wesl`: the dye's strokes, and the shear's.
    const raster = uniform('raster', new Float32Array([width, height, 0, 0]).buffer);
    const shearRaster = uniform(
      'shear-raster',
      new Float32Array([width, height, SHEET_REACH_CELLS, seed.narrowCells]).buffer,
    );
    const coreRaster = uniform(
      'core-raster',
      new Float32Array([width, height, CORE_CELLS, seed.narrowCells / CORE_SHARE ** 2]).buffer,
    );
    const strokeTile = device.createTexture({
      label: 'aurora-band-strokes-tile',
      size: [...fineSize],
      format: 'r16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    scratch.push(strokeTile);
    const strokeView = strokeTile.createView({ label: 'aurora-band-strokes-view' });

    const field = device.createTexture({
      label: 'aurora-band-field',
      size: [width, height, BAND_FRAMES],
      dimension: '3d',
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    const footprint = device.createTexture({
      label: 'aurora-band-footprint',
      size: [...fineSize, BAND_FRAMES],
      dimension: '3d',
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    const fieldView = field.createView({ label: 'aurora-band-field-view' });
    const footprintView = footprint.createView({ label: 'aurora-band-footprint-view' });

    const groups = new Map<string, GPUBindGroup>();
    // Thousands of dispatches share a few dozen groups, so each is made once.
    const group = (
      pipeline: GPUComputePipeline | GPURenderPipeline,
      bindings: BandBakeBindings,
    ): GPUBindGroup => {
      const entries = Object.entries(bindings);
      const key = `${pipeline.label}|${entries.map(([at, bound]) => `${at}:${bound.label}`).join()}`;
      const made =
        groups.get(key) ??
        device.createBindGroup({
          label: `${pipeline.label}-bg`,
          layout: pipeline.getBindGroupLayout(0),
          entries: entries.map(([binding, resource]) => ({
            binding: Number(binding),
            resource: resource instanceof GPUBuffer ? { buffer: resource } : resource,
          })),
        });
      groups.set(key, made);
      return made;
    };
    const over = (
      pass: GPUComputePassEncoder,
      pipeline: GPUComputePipeline,
      bindings: BandBakeBindings,
      size: readonly [number, number],
    ): void => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group(pipeline, bindings));
      pass.dispatchWorkgroups(Math.ceil(size[0] / WORKGROUP), Math.ceil(size[1] / WORKGROUP));
    };
    const overPoints = (
      pass: GPUComputePassEncoder,
      pipeline: GPUComputePipeline,
      bindings: BandBakeBindings,
    ): void => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group(pipeline, bindings));
      pass.dispatchWorkgroups(Math.ceil(pointCount / LINE_WORKGROUP));
    };

    const cycle = (pass: GPUComputePassEncoder, grid: BandSolver, depth: number): void => {
      const { levels, current } = grid;
      const level = levels[depth]!;
      const sweep = (count: number): void => {
        for (let done = 0; done < count; done += 1) {
          const held = current[depth]!;
          over(
            pass,
            smoothPressure,
            { 0: level.uniform, 1: level.cells[held]!, 2: level.cells[1 - held]! },
            level.size,
          );
          current[depth] = 1 - held;
        }
      };
      const coarser = levels[depth + 1];
      if (coarser === undefined) {
        sweep(COARSEST_SWEEPS);
        return;
      }
      sweep(PRE_SWEEPS);
      over(
        pass,
        restrictResidual,
        { 0: coarser.uniform, 3: level.cells[current[depth]!]!, 2: coarser.cells[0] },
        coarser.size,
      );
      current[depth + 1] = 0;
      cycle(pass, grid, depth + 1);
      const held = current[depth]!;
      over(
        pass,
        prolongCorrection,
        {
          0: level.uniform,
          1: level.cells[held]!,
          3: coarser.cells[current[depth + 1]!]!,
          2: level.cells[1 - held]!,
        },
        level.size,
      );
      current[depth] = 1 - held;
      sweep(POST_SWEEPS);
    };
    // Takes `source`, by default the grid's `velocity[1]`, to its divergence-free part in
    // `velocity[0]`.
    const project = (
      pass: GPUComputePassEncoder,
      grid: BandSolver,
      cycles: number,
      source = grid.velocity[1],
    ): void => {
      const { flow, velocity, current } = grid;
      const finest = grid.levels[0]!;
      over(pass, divergenceOf, { 0: flow, 1: source, 4: finest.cells[0] }, grid.size);
      current[0] = 0;
      for (let done = 0; done < cycles; done += 1) cycle(pass, grid, 0);
      over(
        pass,
        projectFlow,
        { 0: flow, 1: source, 3: finest.cells[current[0]]!, 2: velocity[0] },
        grid.size,
      );
    };

    let heldPoints = 0;
    let heldDye = 0;
    const carry = (pass: GPUComputePassEncoder): void => {
      over(
        pass,
        carrierOf,
        { 0: fineUniform, 2: fine.velocity[0], 10: background, 3: carrier },
        fineSize,
      );
    };
    // One fine step: the dye and the points ride the carrier, then the fine velocity does.
    const fineStep = (pass: GPUComputePassEncoder): void => {
      const moving = { 0: fineUniform, 1: carrier, 2: fine.velocity[0] };
      const [from, into] = [dyes[heldDye]!, dyes[1 - heldDye]!];
      carry(pass);
      over(pass, carryDye, { ...moving, 4: from, 5: dyes[2]! }, fineSize);
      over(pass, returnDye, { ...moving, 4: dyes[2]!, 5: dyes[3]! }, fineSize);
      over(pass, correctDye, { ...moving, 4: from, 6: dyes[2]!, 7: dyes[3]!, 5: into }, fineSize);
      heldDye = 1 - heldDye;
      overPoints(pass, advectPoints, {
        ...moving,
        8: points[heldPoints]!,
        9: points[1 - heldPoints]!,
      });
      heldPoints = 1 - heldPoints;
      if (!fluid) return;
      const [carried, returned, fixed] = flows;
      over(pass, carryVelocity, { ...moving, 3: carried }, fineSize);
      over(pass, returnVelocity, { 0: fineUniform, 1: carrier, 2: carried, 3: returned }, fineSize);
      over(pass, correctVelocity, { ...moving, 16: carried, 17: returned, 3: fixed }, fineSize);
      project(pass, fine, FINE_CYCLES, fixed);
    };
    const bandStep = (pass: GPUComputePassEncoder): void => {
      const { flow, velocity } = band;
      over(pass, advectFlow, { 0: flow, 1: velocity[0], 2: velocity[1] }, size);
      project(pass, band, STEP_CYCLES);
      over(pass, spreadFlow, { 0: flow, 1: velocity[0], 2: background }, fineSize);
    };

    // A stage of the distance field, from the line points as they are.
    const measure = (pass: GPUComputePassEncoder, here: GPUBuffer, stage: number): void => {
      overPoints(pass, seedNearest, { 0: jumpGrids[0]!, 1: here, 2: lineAttributes, 3: seeds });
      let flooded = seeds;
      jumpGrids.forEach((jumpGrid, index) => {
        const next = nearest[index % 2]!;
        over(pass, floodNearest, { 0: jumpGrid, 1: here, 4: flooded, 5: next }, size);
        flooded = next;
      });
      over(
        pass,
        measureLines,
        { 0: grid(`stage-${stage}`, stage), 1: here, 2: lineAttributes, 4: flooded, 6: fieldView },
        size,
      );
    };

    let bandSteps = 0;
    for (let stage = 0; stage < BAND_FRAMES; stage += 1) {
      const encoder = device.createCommandEncoder({ label: `aurora-band-stage-${stage}` });
      let pass = encoder.beginComputePass({ label: `aurora-band-flow-${stage}` });
      if (stage === 0) {
        over(pass, seedFlow, { 0: band.flow, 2: band.velocity[1] }, size);
        project(pass, band, SEED_CYCLES);
        over(pass, spreadFlow, { 0: band.flow, 1: band.velocity[0], 2: background }, fineSize);
      }
      for (let step = 0; stage > 0 && step < stepsPerStage; step += 1) {
        fineStep(pass);
        // The band's own solver keeps pace: its steps spread evenly over the fine ones.
        const due = Math.round(
          (((stage - 1) * stepsPerStage + step + 1) * seed.stepsPerStage) / stepsPerStage,
        );
        for (; bandSteps < due; bandSteps += 1) bandStep(pass);
      }
      const here = points[heldPoints]!;
      measure(pass, here, stage);
      pass.end();

      if (stage === 0) {
        const stroke = (label: string, ...rastered: GPUBuffer[]): void => {
          const drawn = encoder.beginRenderPass({
            label: `aurora-band-${label}`,
            colorAttachments: [{ view: strokeView, loadOp: 'clear', storeOp: 'store' }],
          });
          drawn.setPipeline(strokes);
          for (const each of rastered) {
            drawn.setBindGroup(0, group(strokes, { 0: each, 1: here, 2: lineAttributes }));
            // Two instances per segment: the vertex stage draws the periodic copy.
            drawn.draw(6, pointCount * 2);
          }
          drawn.end();
        };
        // The one tile twice: first where the shear is, then the dye.
        if (fluid) {
          stroke('shear-strokes', shearRaster);
          pass = encoder.beginComputePass({ label: 'aurora-band-shear-seed' });
          over(
            pass,
            seedShear,
            { 0: fineUniform, 11: strokeView, 12: fieldView, 13: tileSampler, 3: fine.velocity[1] },
            fineSize,
          );
          project(pass, fine, SEED_CYCLES);
          pass.end();
        }
        stroke('dye-strokes', raster, coreRaster);
        pass = encoder.beginComputePass({ label: 'aurora-band-dye-seed' });
        over(pass, seedDye, { 0: fineUniform, 11: strokeView, 5: dyes[0]! }, fineSize);
        for (let step = 0; fluid && step < LEAD_STAGES * stepsPerStage; step += 1) fineStep(pass);
        if (fluid) {
          // The lines the lead moved: the first stage's field is theirs, measured afresh.
          pass.end();
          encoder.clearBuffer(seeds);
          pass = encoder.beginComputePass({ label: 'aurora-band-lead-field' });
          measure(pass, points[heldPoints]!, stage);
        }
        fineUniform = riding;
      } else {
        pass = encoder.beginComputePass({ label: `aurora-band-keep-${stage}` });
      }
      over(
        pass,
        keepStage,
        {
          0: fineUniform,
          1: carrier,
          2: fine.velocity[0],
          4: dyes[heldDye]!,
          14: snapshots,
          15: keptStages[stage]!,
        },
        fineSize,
      );
      pass.end();
      encoder.copyBufferToBuffer(
        points[heldPoints]!,
        0,
        linePoints,
        stage * pointCount * 8,
        pointCount * 8,
      );
      encoder.clearBuffer(seeds);
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
    }

    // Every stage's dye is kept by now: a stage's distance looks at its neighbours' too.
    const encoder = device.createCommandEncoder({ label: 'aurora-band-footprint' });
    const pass = encoder.beginComputePass({ label: 'aurora-band-footprint' });
    for (let stage = 0; stage < BAND_FRAMES; stage += 1) {
      const kept = keptStages[stage]!;
      over(pass, seedReach, { 0: reachUniform, 1: kept, 3: snapshots, 5: reached[0] }, fineSize);
      floods.forEach((flood, index) =>
        over(
          pass,
          floodReach,
          { 0: reachUniform, 2: flood, 4: reached[index % 2]!, 5: reached[(index + 1) % 2]! },
          fineSize,
        ),
      );
      over(
        pass,
        writeStage,
        {
          0: reachUniform,
          1: kept,
          3: snapshots,
          4: reached[floods.length % 2]!,
          6: footprintView,
        },
        fineSize,
      );
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    for (const made of scratch) made.destroy();

    const baked: AuroraBand = {
      size: [width, height, BAND_FRAMES],
      field,
      footprint,
      linePoints,
      lineAttributes,
      pointCount,
      vortices: seed.vortices,
    };
    return baked;
  };
}
