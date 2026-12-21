/**
 * asteroidPointRenderer — the asteroids as screen-sized additive dots in the depthless HDR
 * accumulation, under the trails' occlusion (lib/trailOcclusion.wesl owns group 0 bindings 0-1; ours
 * are 2, the uniforms, 3-4, the solver's kept list and its tags,
 * and 5-6, its element rows, for the belt band and the size by H). Both draws are indirect over that
 * list, so the pick culls exactly as the dots do. `drawPick` stamps the same instances wider into
 * the overlay pick target with its own uniform and bind group, so a pick never rewrites the frame's.
 * @module
 */

import { rendererFacet } from '../../../../services/gpu/rendererFacet';
import type { AsteroidPointRenderer } from '../@types/AsteroidPointRenderer';
import type { AsteroidPointFrame } from '../@types/AsteroidPointFrame';
import type { AsteroidKeplerSolver } from '../../kepler/@types/AsteroidKeplerSolver';
import type { AsteroidKeplerRows } from '../../kepler/@types/AsteroidKeplerRows';
import type { AsteroidClass } from '../../../../@types/asteroids/AsteroidClass';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  ASTEROID_POINTS_LAYOUT,
  ASTEROID_POINT_PICK_PIPELINE,
  asteroidPointPipeline,
} from './asteroidPointPipelines';
import { packSelection, PICK_SENTINEL_OFFSET } from '../../../../data/selectionEncoding';
import {
  OCCLUDER_UNIFORM_BYTES,
  createTrailOcclusionUniforms,
} from '../../../../services/gpu/renderers/bodies/trailOcclusionUniforms';
import { ASTEROID_CLASSES } from '../../../../data/asteroids/asteroidClasses';
import { ASTEROID_POINT_STYLE } from '../data/asteroidPointStyle';
import { asteroidHCenti } from '../../catalog/utils/asteroidHCenti';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

/** Byte offsets inside `AsteroidUniforms` (`asteroids/points/io.wesl`). */
export const ASTEROID_UNIFORM_OFFSETS = {
  viewProj: 0,
  viewportPx: 64,
  pxPerRad: 72,
  sunFromCamAu: 80,
  windowFade: 92,
  classColor: 96,
  selectedCamRelAu: 160,
  selectedRow: 172,
  pickBase: 176,
  thinGain: 180,
  sizeFullHCenti: 184,
  sizePx: 192,
  dotKnee: 208,
  sizeKneeHCenti: 224,
  sizeMaxScale: 240,
  beltColor: 256,
} as const;
export const ASTEROID_UNIFORM_BYTES = 304;

export function createAsteroidPointRenderer({
  device,
  targetFormat,
  pickCode,
  solver,
}: {
  device: GPUDevice;
  targetFormat: GPUTextureFormat;
  pickCode: number;
  solver: AsteroidKeplerSolver;
}): AsteroidPointRenderer {
  const spec = asteroidPointPipeline(targetFormat);

  const drawBinding = createBinding(
    'asteroid-points',
    (frame, cls) => frame.classLook[cls].dotRadiusPx,
  );
  const pickBinding = createBinding(
    'asteroid-points-pick',
    () => ASTEROID_POINT_STYLE.pickRadiusPx,
  );

  const uniformScratch = new Float32Array(ASTEROID_UNIFORM_BYTES / 4);
  const uniformWords = new Uint32Array(uniformScratch.buffer);
  uniformWords[ASTEROID_UNIFORM_OFFSETS.pickBase / 4] = packSelection(
    pickCode,
    PICK_SENTINEL_OFFSET,
  );

  /** One uniform + occluder buffer pair and its bind group, rebuilt when the depth view or rows change. */
  function createBinding(
    label: string,
    sizePx: (frame: AsteroidPointFrame, cls: AsteroidClass) => number,
  ) {
    const occluderBuffer = device.createBuffer({
      label: `${label}-occluder-uniform`,
      size: OCCLUDER_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const uniformBuffer = device.createBuffer({
      label: `${label}-uniform`,
      size: ASTEROID_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const occluderUniforms = createTrailOcclusionUniforms();
    let cached: {
      readonly depthView: GPUTextureView;
      readonly rows: AsteroidKeplerRows;
      readonly group: GPUBindGroup;
    } | null = null;
    return {
      bind(frame: AsteroidPointFrame, rows: AsteroidKeplerRows): GPUBindGroup {
        occluderUniforms.write(frame.occluders, frame.depth.frame, frame.viewportPx);
        device.queue.writeBuffer(occluderBuffer, 0, occluderUniforms.scratch);
        writeUniforms(uniformBuffer, frame, sizePx);
        if (cached === null || cached.depthView !== frame.depth.view || cached.rows !== rows) {
          cached = {
            depthView: frame.depth.view,
            rows,
            group: device.createBindGroup({
              label: `${label}-bg`,
              layout: bindGroupLayout(device, ASTEROID_POINTS_LAYOUT),
              entries: [
                { binding: 0, resource: { buffer: occluderBuffer } },
                { binding: 1, resource: frame.depth.view },
                { binding: 2, resource: { buffer: uniformBuffer } },
                { binding: 3, resource: { buffer: rows.visible } },
                { binding: 4, resource: { buffer: rows.visibleTags } },
                { binding: 5, resource: { buffer: rows.elementsA } },
                { binding: 6, resource: { buffer: rows.extra } },
              ],
            }),
          };
        }
        return cached.group;
      },
      destroy(): void {
        occluderBuffer.destroy();
        uniformBuffer.destroy();
      },
    };
  }

  function writeUniforms(
    buffer: GPUBuffer,
    frame: AsteroidPointFrame,
    sizePx: (frame: AsteroidPointFrame, cls: AsteroidClass) => number,
  ): void {
    const o = ASTEROID_UNIFORM_OFFSETS;
    const u = uniformScratch;
    u.set(frame.vp, o.viewProj / 4);
    u.set(frame.viewportPx, o.viewportPx / 4);
    u[o.pxPerRad / 4] = frame.pxPerRad;
    u.set(frame.sunFromCamAu, o.sunFromCamAu / 4);
    ASTEROID_CLASSES.forEach((cls, k) => {
      const look = frame.classLook[cls];
      u.set(look.color, o.classColor / 4 + 4 * k);
      u[o.classColor / 4 + 4 * k + 3] = frame.classFade[cls];
      u[o.sizePx / 4 + k] = sizePx(frame, cls);
      u[o.dotKnee / 4 + k] = look.dotKnee;
      u[o.sizeKneeHCenti / 4 + k] = asteroidHCenti(look.sizeKneeH);
      u[o.sizeMaxScale / 4 + k] = frame.sizeByH ? look.sizeMaxScale : 1;
    });
    u.set(frame.selectedCamRelAu, o.selectedCamRelAu / 4);
    uniformWords[o.selectedRow / 4] = frame.selectedRow;
    u[o.windowFade / 4] = frame.windowFade;
    u[o.thinGain / 4] = frame.thinGain;
    u[o.sizeFullHCenti / 4] = asteroidHCenti(ASTEROID_POINT_STYLE.sizeFullH);
    frame.beltColors.forEach((color, k) => u.set(color, o.beltColor / 4 + 4 * k));
    device.queue.writeBuffer(buffer, 0, u);
  }

  function record(
    pass: GPURenderPassEncoder,
    frame: AsteroidPointFrame,
    binding: ReturnType<typeof createBinding>,
    target: RenderPipelineSpec,
  ): void {
    const rows = solver.rows();
    if (rows === null) return;
    pass.setPipeline(pipeline(device, target));
    pass.setBindGroup(0, binding.bind(frame, rows));
    pass.drawIndirect(rows.draws, 0);
  }

  return {
    label: 'asteroidPointRenderer',
    draw: (pass, frame) => record(pass, frame, drawBinding, spec),
    drawPick: (pass, frame) => record(pass, frame, pickBinding, ASTEROID_POINT_PICK_PIPELINE),
    pipelineSpecs: [spec],
    pick: rendererFacet('asteroidPointRendererPick', [ASTEROID_POINT_PICK_PIPELINE]),
    destroy() {
      drawBinding.destroy();
      pickBinding.destroy();
    },
  };
}
