/**
 * auroraRenderer — a fullscreen raymarch of the auroral curtains into the reduced-res `aurora`
 * target (one/one additive, the additive upsample's contract). The forecast grid is one baked
 * snapshot, reduced here to the band table; the baked band arrives later through `setBand`.
 *
 * Uniform block = `AuroraUniforms` in `shaders/aurora/io.wesl`, 88 f32. Float offsets:
 * 0 rayBase, 3 earthRadiusKm · 4 rayAcrossU, 7 intensity · 8 rayAcrossV, 11 debugView ·
 * 12 camPosKm, 15 stripAcrossKm · 16 depthInvMvp · 32 depthCamPosKm, 35 driftStrips · 36 curtainLoop ·
 * 40 greenRgb, 43 shellBottomKm · 44 fringeRgb, 47 shellTopKm · 48 redRgb, 51 sectors ·
 * 52 airBottomKm, airTopKm, bandSwing, bandDriftTiles · 56 bandSize, 59 bandCellKm ·
 * 60 bandTiles, strandGain, brightness · 64 ovalCentre[2] · 72 ovalEast[2] · 80 ovalNorth[2].
 */

import vsCode from '../../../../services/gpu/shaders/aurora/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/aurora/fragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { EARTH_DATUM_RADIUS_M } from '../../../../data/bodies/earthDatumRadiusM';
import { BLUE_NOISE_MASK_SLICES } from '../../../../data/volume/blueNoiseMask';
import { floatToF16 } from '../../../../utils/math/floatToF16';
import type { AuroraBand } from '../../band/@types/AuroraBand';
import type { AuroraRenderer } from '../@types/AuroraRenderer';
import type { OvalBandTable } from '../../oval/@types/OvalBandTable';
import { BAND_CELL_KM, BAND_TILES } from '../../band/data/auroraBand.constants';
import { AURORA_DEBUG_VIEWS } from '../data/auroraDebugViews';
import {
  CURTAIN_INTENSITY,
  FRINGE_BLUE_LINE_NM,
  FRINGE_RED_LINE_NM,
  FRINGE_RED_SHARE,
  GREEN_LINE_NM,
  RED_LINE_NM,
} from '../data/curtainEmission.constants';
import { CURTAIN_FLIPBOOK } from '../data/curtainFlipbook';
import { DEPOSITION_PROFILE } from '../data/depositionProfile';
import {
  OVAL_BAND_SECTORS,
  OVAL_GRID_HEIGHT,
  OVAL_GRID_WIDTH,
} from '../../oval/data/ovalGrid.constants';
import { emissionLineRgb } from '../utils/emissionLineRgb';
import { createEarthTransmittanceLut } from './createEarthTransmittanceLut';

const UNIFORM_FLOATS = 88;

function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** A line colour scaled so its brightest channel is 1: the intensity constant carries the level. */
function unitPeak(rgb: readonly number[]): number[] {
  const peak = Math.max(...rgb);
  return rgb.map((channel) => channel / peak);
}

/** @param oval the forecast grid's bytes, drawn by the Outline debug view only
 *  @param outline that grid reduced to the band table */
export function createAuroraRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  oval: Uint8Array<ArrayBuffer>,
  outline: OvalBandTable,
): AuroraRenderer {
  const ovalTexture = device.createTexture({
    label: 'aurora-oval',
    size: [OVAL_GRID_WIDTH, OVAL_GRID_HEIGHT],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: ovalTexture }, oval, { bytesPerRow: OVAL_GRID_WIDTH }, [
    OVAL_GRID_WIDTH,
    OVAL_GRID_HEIGHT,
  ]);

  const flipbookSize = [CURTAIN_FLIPBOOK.width, CURTAIN_FLIPBOOK.height, CURTAIN_FLIPBOOK.frames];
  const flipbookTexture = device.createTexture({
    label: 'aurora-curtain-flipbook',
    size: flipbookSize,
    dimension: '3d',
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: flipbookTexture },
    bytesOf(CURTAIN_FLIPBOOK.base64),
    { bytesPerRow: CURTAIN_FLIPBOOK.width, rowsPerImage: CURTAIN_FLIPBOOK.height },
    flipbookSize,
  );

  // N x 1, not 1D: WebKit has no `textureSampleLevel` for `texture_1d` (RENDERER.md).
  const profileCount = DEPOSITION_PROFILE.values.length;
  const profileTexture = device.createTexture({
    label: 'aurora-height-profiles',
    size: [profileCount, 1],
    format: 'rg16float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: profileTexture },
    Uint16Array.from({ length: profileCount * 2 }, (_, index) =>
      floatToF16(
        (index % 2 === 0 ? DEPOSITION_PROFILE.values : DEPOSITION_PROFILE.red)[index >> 1]!,
      ),
    ),
    {},
    [profileCount, 1],
  );

  const tableBuffer = device.createBuffer({
    label: 'aurora-band-table',
    size: outline.table.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(tableBuffer, 0, outline.table);

  const air = createEarthTransmittanceLut(device);

  // Longitude, the band's length and the strip's length wrap; everything else clamps.
  const wrapSampler = device.createSampler({
    label: 'aurora-wrap-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'repeat',
  });
  const lutSampler = device.createSampler({
    label: 'aurora-lut-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const uniformData = new Float32Array(UNIFORM_FLOATS);
  const uniformBuffer = device.createBuffer({
    label: 'aurora-uniforms',
    size: uniformData.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const green = unitPeak(emissionLineRgb(GREEN_LINE_NM));
  const red = unitPeak(emissionLineRgb(RED_LINE_NM));
  const fringeRed = unitPeak(emissionLineRgb(FRINGE_RED_LINE_NM));
  const fringe = unitPeak(emissionLineRgb(FRINGE_BLUE_LINE_NM)).map(
    (blue, channel) => blue * (1 - FRINGE_RED_SHARE) + fringeRed[channel]! * FRINGE_RED_SHARE,
  );

  const float = { sampleType: 'float' } as const;
  const volume = { sampleType: 'float', viewDimension: '3d' } as const;
  const bindGroupLayout = device.createBindGroupLayout({
    label: 'aurora-bgl',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: float },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: volume },
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: float },
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: float },
      { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: float },
      { binding: 9, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
      { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: volume },
      { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: volume },
    ],
  });
  const pipeline = device.createRenderPipeline({
    label: 'aurora-pipeline',
    layout: device.createPipelineLayout({
      label: 'aurora-pipeline-layout',
      bindGroupLayouts: [bindGroupLayout],
    }),
    vertex: {
      module: createShaderModuleWithDevLog(device, vsCode, 'aurora.vertex'),
      entryPoint: 'vs',
    },
    fragment: {
      module: createShaderModuleWithDevLog(device, fsCode, 'aurora.fragment'),
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  });

  const ovalView = ovalTexture.createView();
  const flipbookView = flipbookTexture.createView();
  const profileView = profileTexture.createView();
  const airView = air.texture.createView();
  let band: AuroraBand | null = null;
  let destroyed = false;
  // Rebuilt when the sampled depth view changes (a resize, or the far placeholder), the mask
  // does, or the band is replaced (`setBand` clears it).
  let cached: {
    readonly depthView: GPUTextureView;
    readonly jitterMask: GPUTexture;
    readonly group: GPUBindGroup;
  } | null = null;

  const release = (held: AuroraBand | null): void => {
    held?.field.destroy();
    held?.footprint.destroy();
    held?.linePoints.destroy();
    held?.lineAttributes.destroy();
  };

  return {
    setBand(next) {
      release(band);
      cached = null;
      // A bake may finish after the Layer has gone: its band is freed, not kept.
      band = destroyed ? null : next;
      if (destroyed) release(next);
    },
    draw(pass, frame) {
      if (band === null) return;
      uniformData.fill(0);
      uniformData.set(frame.rayBase, 0);
      uniformData[3] = EARTH_DATUM_RADIUS_M / 1000;
      uniformData.set(frame.rayAcrossU, 4);
      uniformData[7] = CURTAIN_INTENSITY * frame.opacity;
      uniformData.set(frame.rayAcrossV, 8);
      uniformData[11] = AURORA_DEBUG_VIEWS.indexOf(frame.debugView);
      uniformData.set(frame.camPosKm, 12);
      uniformData[15] = CURTAIN_FLIPBOOK.acrossKm;
      // A null frame binds the far placeholder, so the shader never reads these.
      if (frame.depth.frame !== null) {
        uniformData.set(frame.depth.frame.invMvp, 16);
        uniformData.set(frame.depth.frame.camPosKm, 32);
      }
      uniformData[35] = frame.loop.driftStrips;
      uniformData[36] = frame.loop.firstPhase;
      uniformData[37] = frame.loop.secondPhase;
      uniformData[38] = frame.loop.secondWeight;
      // The slice follows the loop, so the grain is as repeatable as the curtains.
      uniformData[39] = Math.floor(frame.loop.firstPhase * 4096) % BLUE_NOISE_MASK_SLICES;
      uniformData.set(green, 40);
      uniformData[43] = DEPOSITION_PROFILE.bottomKm;
      uniformData.set(fringe, 44);
      uniformData[47] = DEPOSITION_PROFILE.topKm;
      uniformData.set(red, 48);
      uniformData[51] = OVAL_BAND_SECTORS;
      uniformData[52] = air.bottomKm;
      uniformData[53] = air.topKm;
      uniformData[54] = frame.band.swing;
      uniformData[55] = frame.band.driftTiles;
      uniformData.set(band.size, 56);
      uniformData[59] = BAND_CELL_KM;
      uniformData[60] = BAND_TILES;
      uniformData[61] = frame.sheet.strandGain;
      uniformData[62] = frame.sheet.brightness;
      outline.frames.forEach((ovalFrame, hemisphere) => {
        uniformData.set(ovalFrame.centre, 64 + hemisphere * 4);
        uniformData.set(ovalFrame.east, 72 + hemisphere * 4);
        uniformData.set(ovalFrame.north, 80 + hemisphere * 4);
      });
      device.queue.writeBuffer(uniformBuffer, 0, uniformData);

      if (
        cached === null ||
        cached.depthView !== frame.depth.view ||
        cached.jitterMask !== frame.jitterMask
      ) {
        cached = {
          depthView: frame.depth.view,
          jitterMask: frame.jitterMask,
          group: device.createBindGroup({
            label: 'aurora-bg',
            layout: bindGroupLayout,
            entries: [
              { binding: 0, resource: { buffer: uniformBuffer } },
              { binding: 1, resource: frame.depth.view },
              { binding: 2, resource: ovalView },
              { binding: 3, resource: wrapSampler },
              { binding: 4, resource: flipbookView },
              { binding: 5, resource: profileView },
              { binding: 6, resource: lutSampler },
              { binding: 7, resource: airView },
              { binding: 8, resource: frame.jitterMask.createView() },
              { binding: 9, resource: { buffer: tableBuffer } },
              { binding: 10, resource: band.field.createView() },
              { binding: 11, resource: band.footprint.createView() },
            ],
          }),
        };
      }
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, cached.group);
      pass.draw(3, 1, 0, 0);
    },
    destroy() {
      release(band);
      band = null;
      destroyed = true;
      ovalTexture.destroy();
      flipbookTexture.destroy();
      profileTexture.destroy();
      air.texture.destroy();
      tableBuffer.destroy();
      uniformBuffer.destroy();
    },
  };
}
