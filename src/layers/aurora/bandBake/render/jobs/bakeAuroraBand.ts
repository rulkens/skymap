import type { StructLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import { compileAllSpecs } from '../../../../../services/gpu/compileAllSpecs';
import { ready } from '../../../../../services/gpu/ready';
import { createTextureResource } from '../../../../../services/gpu/resources/createTextureResource';
import { gpuBuffer } from '../../../../../services/gpu/resources/gpuBuffer';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import type { AuroraBand } from '../../../band/@types/AuroraBand';
import type { BandSeed } from '../../../band/@types/BandSeed';
import {
  BAND_CELL_KM,
  BAND_DYE_REACH_TEXELS,
  BAND_FINE_CELLS,
  BAND_FRAMES,
  BAND_HEIGHT_CELLS,
  BAND_REACH_KM,
  BAND_WIDTH_CELLS,
} from '../../../band/data/auroraBand.constants';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import type { BandSolver } from '../../@types/BandSolver';
import type { PressureLevel } from '../../@types/PressureLevel';
import {
  COARSEST_SWEEPS,
  CORE_CELLS,
  CORE_SHARE,
  FINE_CYCLES,
  LEAD_STAGES,
  LINE_WORKGROUP,
  POST_SWEEPS,
  PRE_SWEEPS,
  SEED_CYCLES,
  SHEAR_CELLS,
  SHEET_REACH_CELLS,
  SHEET_SHEAR_CELLS,
  STEP_CYCLES,
  WORKGROUP,
} from '../../data/bandBake.constants';
import {
  FINE_LAYOUT,
  FLOOD_LAYOUT,
  FLOW_LAYOUT,
  GRID_LAYOUT,
  KEPT_LAYOUT,
  LEVEL_LAYOUT,
  RASTER_LAYOUT,
  REACH_LAYOUT,
} from '../../data/bandBakeStructLayouts.constants';
import { floodJumps } from '../../utils/floodJumps';
import { vortexRows } from '../../../band/utils/vortexRows';
import { BAND_DISTANCE_LAYOUTS } from '../layouts/bandDistanceLayouts';
import { BAND_FLOW_LAYOUTS } from '../layouts/bandFlowLayouts';
import { BAND_PRESSURE_LAYOUTS } from '../layouts/bandPressureLayouts';
import { BAND_STROKES_LAYOUT } from '../layouts/bandStrokesLayout';
import { DYE_REACH_LAYOUTS } from '../layouts/dyeReachLayouts';
import { FINE_FLUID_LAYOUTS } from '../layouts/fineFluidLayouts';
import { AURORA_WRAP_SAMPLER } from '../../../band/render/samplers/auroraWrapSampler';

/**
 * Bakes a seed into a new band, which the caller owns: the band's flow from its vortices, and
 * riding on it the fine fluid, which starts as a shear layer along every line and carries a wide
 * band of dye and the line points. A stage is kept every so many steps: the lines' distance
 * field, and the dye, which is the footprint the march lights. One continuous run, the first
 * stage after a short lead. One submit per stage, each awaited, so frames keep drawing between
 * them; every scratch buffer lives for one bake. Nothing races and nothing is random here, so one
 * device gives one band per seed; another GPU may round differently, and the fluid amplifies
 * that into different eddies.
 *
 * @param pleatKm the fine strip's periodic length: the labels are stored as a phase of it
 */
export const bakeAuroraBand: JobFn<
  BandBakeDef,
  [seed: BandSeed, pleatKm: number],
  AuroraBand
> = async (baker, seed, pleatKm) => {
  const { device } = baker;
  await compileAllSpecs(baker);
  const compiled = ready(device, baker);
  if (compiled === null) throw new Error('bakeAuroraBand: the bake pipelines are not compiled');
  const { pipelines } = compiled;

  const width = BAND_WIDTH_CELLS;
  const height = BAND_HEIGHT_CELLS;
  const size = [width, height] as const;
  const fineSize = [width * BAND_FINE_CELLS, height * BAND_FINE_CELLS] as const;
  const fineCells = fineSize[0] * fineSize[1];
  const pointCount = seed.points.length / 2;
  const scratch: { destroy(): void }[] = [];
  const STORAGE = GPUBufferUsage.STORAGE;
  const buffer = (label: string, bytes: number, usage = STORAGE, keep = false): GPUBuffer => {
    const made = gpuBuffer(device, `aurora-band-${label}`, usage, bytes);
    if (!keep) scratch.push(made);
    return made;
  };
  const uniform = <Values>(label: string, layout: StructLayout<Values>, values: Values) => {
    const data = new Float32Array(layout.size >> 2);
    writeUniforms(layout, data, values);
    const made = gpuBuffer(device, `aurora-band-${label}`, GPUBufferUsage.UNIFORM, data);
    scratch.push(made);
    return made;
  };
  const pair = (label: string, bytes: number, usage = STORAGE): [GPUBuffer, GPUBuffer] => [
    buffer(`${label}-a`, bytes, usage),
    buffer(`${label}-b`, bytes, usage),
  ];

  // One grid's flow uniform, pressure levels and velocity pair; the fine one has no vortices.
  const solver = (name: string, [across, rows]: readonly [number, number]): BandSolver => {
    const levels: PressureLevel[] = [];
    for (let [cols, lines] = [across, rows]; lines >= 1; cols /= 2, lines /= 2) {
      const index = levels.length;
      levels.push({
        size: [cols, lines],
        uniform: uniform(`${name}-level-${index}`, LEVEL_LAYOUT, { size: [cols, lines] }),
        cells: pair(`${name}-level-${index}`, cols * lines * 8),
      });
    }
    return {
      size: [across, rows],
      flow: uniform(`${name}-flow`, FLOW_LAYOUT, {
        size: [across, rows],
        vortexCount: name === 'band' ? seed.vortices.length / 4 : 0,
        shearSpeed: seed.shearSpeed,
        shearCells: SHEAR_CELLS,
        vortices: vortexRows(name === 'band' ? seed.vortices : new Float32Array(0)),
      }),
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
  const lineAttributes = gpuBuffer(device, 'aurora-band-line-attributes', STORAGE, seed.attributes);
  const linePoints = buffer(
    'line-points',
    BAND_FRAMES * pointCount * 8,
    STORAGE | GPUBufferUsage.COPY_DST,
    true,
  );

  const seeds = buffer('seeds', width * height * 4, STORAGE | GPUBufferUsage.COPY_DST);
  const nearest = pair('nearest', width * height * 4);
  const reachCells = BAND_REACH_KM / BAND_CELL_KM;
  // `index` is a flood's jump or the stage written.
  const grid = (label: string, index: number): GPUBuffer =>
    uniform(label, GRID_LAYOUT, {
      size,
      index,
      reachCells,
      cellKm: BAND_CELL_KM,
      pleatKm,
    });
  const jumpGrids = floodJumps(reachCells).map((jump, index) => grid(`jump-${index}`, jump));

  // The fine fluid runs when it has steps; with none the dye still rides the band's flow.
  const fluid = seed.fluidSteps > 0;
  const stepsPerStage = fluid ? seed.fluidSteps : seed.stepsPerStage;
  // `bandPace` is the band's steps per fine step.
  const fineBlock = (label: string, bandPace: number): GPUBuffer =>
    uniform(label, FINE_LAYOUT, {
      size: fineSize,
      scale: BAND_FINE_CELLS,
      backgroundStep: bandPace,
      shearSpeed: seed.fluidShear,
      shearCells: SHEET_SHEAR_CELLS,
      perturbation: seed.fluidPerturbation,
      seed: seed.seed,
      cellKm: BAND_CELL_KM / BAND_FINE_CELLS,
      firstStage: 0.5 / BAND_FRAMES,
    });
  const riding = fineBlock('fine', seed.stepsPerStage / stepsPerStage);
  const leading = fineBlock('fine-lead', 0);
  let fineUniform = leading;
  const keptStages = Array.from({ length: BAND_FRAMES }, (_, stage) =>
    uniform(`kept-${stage}`, KEPT_LAYOUT, { stage }),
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
  const reachUniform = uniform('reach', REACH_LAYOUT, { size: fineSize, stages: BAND_FRAMES });
  const floods = floodJumps(BAND_DYE_REACH_TEXELS).map((jump, index) =>
    uniform(`flood-${index}`, FLOOD_LAYOUT, { jump }),
  );
  // The dye's strokes, and the shear's.
  const raster = uniform('raster', RASTER_LAYOUT, { size, shearCells: 0, narrowCells: 0 });
  const shearRaster = uniform('shear-raster', RASTER_LAYOUT, {
    size,
    shearCells: SHEET_REACH_CELLS,
    narrowCells: seed.narrowCells,
  });
  const coreRaster = uniform('core-raster', RASTER_LAYOUT, {
    size,
    shearCells: CORE_CELLS,
    narrowCells: seed.narrowCells / CORE_SHARE ** 2,
  });
  const strokeTile = createTextureResource(
    device,
    textureSpec({
      size: [...fineSize],
      format: 'r16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
    'aurora-band-strokes-tile',
  );
  scratch.push(strokeTile);
  const strokeView = strokeTile.createView({ label: 'aurora-band-strokes-view' });
  const tileSampler = sampler(device, AURORA_WRAP_SAMPLER);

  const field = createTextureResource(
    device,
    textureSpec({
      size: [width, height, BAND_FRAMES],
      dimension: '3d',
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }),
    'aurora-band-field',
  );
  const footprint = createTextureResource(
    device,
    textureSpec({
      size: [...fineSize, BAND_FRAMES],
      dimension: '3d',
      format: 'rgba8unorm',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }),
    'aurora-band-footprint',
  );
  const fieldView = field.createView({ label: 'aurora-band-field-view' });
  const footprintView = footprint.createView({ label: 'aurora-band-footprint-view' });

  // Thousands of dispatches share a few dozen groups: `bindGroup` makes each once.
  const over = (
    pass: GPUComputePassEncoder,
    pipeline: GPUComputePipeline,
    group: GPUBindGroup,
    [across, rows]: readonly [number, number],
  ): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(across / WORKGROUP), Math.ceil(rows / WORKGROUP));
  };
  const overPoints = (
    pass: GPUComputePassEncoder,
    pipeline: GPUComputePipeline,
    group: GPUBindGroup,
  ): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(pointCount / LINE_WORKGROUP));
  };

  const cycle = (pass: GPUComputePassEncoder, solved: BandSolver, depth: number): void => {
    const { levels, current } = solved;
    const level = levels[depth]!;
    const sweep = (count: number): void => {
      for (let done = 0; done < count; done += 1) {
        const held = current[depth]!;
        over(
          pass,
          pipelines.smoothPressure,
          bindGroup(device, BAND_PRESSURE_LAYOUTS.smoothPressure, {
            level: level.uniform,
            source: level.cells[held]!,
            result: level.cells[1 - held]!,
          }),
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
      pipelines.restrictResidual,
      bindGroup(device, BAND_PRESSURE_LAYOUTS.restrictResidual, {
        level: coarser.uniform,
        other: level.cells[current[depth]!]!,
        result: coarser.cells[0],
      }),
      coarser.size,
    );
    current[depth + 1] = 0;
    cycle(pass, solved, depth + 1);
    const held = current[depth]!;
    over(
      pass,
      pipelines.prolongCorrection,
      bindGroup(device, BAND_PRESSURE_LAYOUTS.prolongCorrection, {
        level: level.uniform,
        source: level.cells[held]!,
        other: coarser.cells[current[depth + 1]!]!,
        result: level.cells[1 - held]!,
      }),
      level.size,
    );
    current[depth] = 1 - held;
    sweep(POST_SWEEPS);
  };
  // Takes `source`, by default the grid's `velocity[1]`, to its divergence-free part in
  // `velocity[0]`.
  const project = (
    pass: GPUComputePassEncoder,
    solved: BandSolver,
    cycles: number,
    source = solved.velocity[1],
  ): void => {
    const { flow, velocity, current } = solved;
    const finest = solved.levels[0]!;
    over(
      pass,
      pipelines.divergenceOf,
      bindGroup(device, BAND_FLOW_LAYOUTS.divergenceOf, {
        flow,
        velocityIn: source,
        pressureOut: finest.cells[0],
      }),
      solved.size,
    );
    current[0] = 0;
    for (let done = 0; done < cycles; done += 1) cycle(pass, solved, 0);
    over(
      pass,
      pipelines.projectFlow,
      bindGroup(device, BAND_FLOW_LAYOUTS.projectFlow, {
        flow,
        velocityIn: source,
        pressureIn: finest.cells[current[0]]!,
        velocityOut: velocity[0],
      }),
      solved.size,
    );
  };

  let heldPoints = 0;
  let heldDye = 0;
  // One fine step: the dye and the points ride the carrier, then the fine velocity does.
  const fineStep = (pass: GPUComputePassEncoder): void => {
    const moving = { fine: fineUniform, carrier, velocityIn: fine.velocity[0] };
    const [from, into] = [dyes[heldDye]!, dyes[1 - heldDye]!];
    over(
      pass,
      pipelines.carrierOf,
      bindGroup(device, FINE_FLUID_LAYOUTS.carrierOf, {
        fine: fineUniform,
        velocityIn: fine.velocity[0],
        background,
        velocityOut: carrier,
      }),
      fineSize,
    );
    over(
      pass,
      pipelines.carryDye,
      bindGroup(device, FINE_FLUID_LAYOUTS.carryDye, { ...moving, dyeIn: from, dyeOut: dyes[2]! }),
      fineSize,
    );
    over(
      pass,
      pipelines.returnDye,
      bindGroup(device, FINE_FLUID_LAYOUTS.returnDye, {
        ...moving,
        dyeIn: dyes[2]!,
        dyeOut: dyes[3]!,
      }),
      fineSize,
    );
    over(
      pass,
      pipelines.correctDye,
      bindGroup(device, FINE_FLUID_LAYOUTS.correctDye, {
        ...moving,
        dyeIn: from,
        carried: dyes[2]!,
        returned: dyes[3]!,
        dyeOut: into,
      }),
      fineSize,
    );
    heldDye = 1 - heldDye;
    overPoints(
      pass,
      pipelines.advectPoints,
      bindGroup(device, FINE_FLUID_LAYOUTS.advectPoints, {
        ...moving,
        pointsIn: points[heldPoints]!,
        pointsOut: points[1 - heldPoints]!,
      }),
    );
    heldPoints = 1 - heldPoints;
    if (!fluid) return;
    const [carried, returned, fixed] = flows;
    over(
      pass,
      pipelines.carryVelocity,
      bindGroup(device, FINE_FLUID_LAYOUTS.carryVelocity, { ...moving, velocityOut: carried }),
      fineSize,
    );
    over(
      pass,
      pipelines.returnVelocity,
      bindGroup(device, FINE_FLUID_LAYOUTS.returnVelocity, {
        fine: fineUniform,
        carrier,
        velocityIn: carried,
        velocityOut: returned,
      }),
      fineSize,
    );
    over(
      pass,
      pipelines.correctVelocity,
      bindGroup(device, FINE_FLUID_LAYOUTS.correctVelocity, {
        ...moving,
        carriedFlow: carried,
        returnedFlow: returned,
        velocityOut: fixed,
      }),
      fineSize,
    );
    project(pass, fine, FINE_CYCLES, fixed);
  };
  const spread = (pass: GPUComputePassEncoder): void => {
    over(
      pass,
      pipelines.spreadFlow,
      bindGroup(device, BAND_FLOW_LAYOUTS.spreadFlow, {
        flow: band.flow,
        velocityIn: band.velocity[0],
        velocityOut: background,
      }),
      fineSize,
    );
  };
  const bandStep = (pass: GPUComputePassEncoder): void => {
    const { flow, velocity } = band;
    over(
      pass,
      pipelines.advectFlow,
      bindGroup(device, BAND_FLOW_LAYOUTS.advectFlow, {
        flow,
        velocityIn: velocity[0],
        velocityOut: velocity[1],
      }),
      size,
    );
    project(pass, band, STEP_CYCLES);
    spread(pass);
  };

  // A stage of the distance field, from the line points as they are.
  const measure = (pass: GPUComputePassEncoder, here: GPUBuffer, stage: number): void => {
    overPoints(
      pass,
      pipelines.seedNearest,
      bindGroup(device, BAND_DISTANCE_LAYOUTS.seedNearest, {
        grid: jumpGrids[0]!,
        points: here,
        attributes: lineAttributes,
        seeds,
      }),
    );
    let flooded = seeds;
    jumpGrids.forEach((jumpGrid, index) => {
      const next = nearest[index % 2]!;
      over(
        pass,
        pipelines.floodNearest,
        bindGroup(device, BAND_DISTANCE_LAYOUTS.floodNearest, {
          grid: jumpGrid,
          points: here,
          nearestIn: flooded,
          nearestOut: next,
        }),
        size,
      );
      flooded = next;
    });
    over(
      pass,
      pipelines.measureLines,
      bindGroup(device, BAND_DISTANCE_LAYOUTS.measureLines, {
        grid: grid(`stage-${stage}`, stage),
        points: here,
        attributes: lineAttributes,
        nearestIn: flooded,
        fieldOut: fieldView,
      }),
      size,
    );
  };

  let bandSteps = 0;
  for (let stage = 0; stage < BAND_FRAMES; stage += 1) {
    const encoder = device.createCommandEncoder({ label: `aurora-band-stage-${stage}` });
    let pass = encoder.beginComputePass({ label: `aurora-band-flow-${stage}` });
    if (stage === 0) {
      over(
        pass,
        pipelines.seedFlow,
        bindGroup(device, BAND_FLOW_LAYOUTS.seedFlow, {
          flow: band.flow,
          velocityOut: band.velocity[1],
        }),
        size,
      );
      project(pass, band, SEED_CYCLES);
      spread(pass);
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
        drawn.setPipeline(pipelines.strokes);
        for (const each of rastered) {
          drawn.setBindGroup(
            0,
            bindGroup(device, BAND_STROKES_LAYOUT, {
              raster: each,
              points: here,
              attributes: lineAttributes,
            }),
          );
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
          pipelines.seedShear,
          bindGroup(device, FINE_FLUID_LAYOUTS.seedShear, {
            fine: fineUniform,
            strokes: strokeView,
            bandField: fieldView,
            tileSampler,
            velocityOut: fine.velocity[1],
          }),
          fineSize,
        );
        project(pass, fine, SEED_CYCLES);
        pass.end();
      }
      stroke('dye-strokes', raster, coreRaster);
      pass = encoder.beginComputePass({ label: 'aurora-band-dye-seed' });
      over(
        pass,
        pipelines.seedDye,
        bindGroup(device, FINE_FLUID_LAYOUTS.seedDye, {
          fine: fineUniform,
          strokes: strokeView,
          dyeOut: dyes[0]!,
        }),
        fineSize,
      );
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
      pipelines.keepStage,
      bindGroup(device, FINE_FLUID_LAYOUTS.keepStage, {
        fine: fineUniform,
        carrier,
        velocityIn: fine.velocity[0],
        dyeIn: dyes[heldDye]!,
        snapshots,
        kept: keptStages[stage]!,
      }),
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
    over(
      pass,
      pipelines.seedReach,
      bindGroup(device, DYE_REACH_LAYOUTS.seedReach, {
        reach: reachUniform,
        kept,
        snapshots,
        nearestOut: reached[0],
      }),
      fineSize,
    );
    floods.forEach((flood, index) =>
      over(
        pass,
        pipelines.floodReach,
        bindGroup(device, DYE_REACH_LAYOUTS.floodReach, {
          reach: reachUniform,
          flood,
          nearestIn: reached[index % 2]!,
          nearestOut: reached[(index + 1) % 2]!,
        }),
        fineSize,
      ),
    );
    over(
      pass,
      pipelines.writeStage,
      bindGroup(device, DYE_REACH_LAYOUTS.writeStage, {
        reach: reachUniform,
        kept,
        snapshots,
        nearestIn: reached[floods.length % 2]!,
        footprint: footprintView,
      }),
      fineSize,
    );
  }
  pass.end();
  device.queue.submit([encoder.finish()]);
  await device.queue.onSubmittedWorkDone();
  for (const made of scratch) made.destroy();

  return {
    size: [width, height, BAND_FRAMES],
    field,
    footprint,
    linePoints,
    lineAttributes,
    pointCount,
    vortices: seed.vortices,
  };
};
