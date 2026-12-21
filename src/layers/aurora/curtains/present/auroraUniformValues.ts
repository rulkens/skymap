import { EARTH_DATUM_RADIUS_M } from '../../../../data/bodies/earthDatumRadiusM';
import { BLUE_NOISE_MASK_SLICES } from '../../../../data/volume/blueNoiseMask';
import type { AuroraBand } from '../../band/@types/AuroraBand';
import { BAND_CELL_KM, BAND_TILES } from '../../band/data/auroraBand.constants';
import type { OvalFrame } from '../../oval/@types/OvalFrame';
import { OVAL_BAND_SECTORS } from '../../oval/data/ovalGrid.constants';
import type { AuroraFrame } from '../@types/AuroraFrame';
import type { AuroraUniformValues } from '../@types/AuroraUniformValues';
import { AURORA_DEBUG_VIEWS } from '../data/auroraDebugViews.constants';
import { CURTAIN_INTENSITY } from '../data/curtainEmission.constants';
import { CURTAIN_FLIPBOOK } from '../data/curtainFlipbook.constants';
import { FRINGE_RGB, GREEN_LINE_RGB, RED_LINE_RGB } from '../data/curtainLineRgb.constants';
import { DEPOSITION_PROFILE } from '../data/depositionProfile.constants';
import { EARTH_AIR } from '../data/earthAir.constants';

/** One draw's `AuroraUniforms`, from the frame, the band marched through and the two ovals' charts. */
export function auroraUniformValues(
  frame: AuroraFrame,
  band: AuroraBand,
  ovalFrames: readonly [OvalFrame, OvalFrame],
): AuroraUniformValues {
  const { loop, depth } = frame;
  return {
    rayBase: frame.rayBase,
    earthRadiusKm: EARTH_DATUM_RADIUS_M / 1000,
    rayAcrossU: frame.rayAcrossU,
    intensity: CURTAIN_INTENSITY * frame.opacity,
    rayAcrossV: frame.rayAcrossV,
    debugView: AURORA_DEBUG_VIEWS.indexOf(frame.debugView),
    camPosKm: frame.camPosKm,
    stripAcrossKm: CURTAIN_FLIPBOOK.acrossKm,
    depthInvMvp: depth?.invMvp ?? new Float32Array(16),
    depthCamPosKm: depth?.camPosKm ?? [0, 0, 0],
    driftStrips: loop.driftStrips,
    curtainLoop: [
      loop.firstPhase,
      loop.secondPhase,
      loop.secondWeight,
      // The slice follows the loop, so the grain is as repeatable as the curtains.
      Math.floor(loop.firstPhase * 4096) % BLUE_NOISE_MASK_SLICES,
    ],
    greenRgb: GREEN_LINE_RGB,
    shellBottomKm: DEPOSITION_PROFILE.bottomKm,
    fringeRgb: FRINGE_RGB,
    shellTopKm: DEPOSITION_PROFILE.topKm,
    redRgb: RED_LINE_RGB,
    sectors: OVAL_BAND_SECTORS,
    airBottomKm: EARTH_AIR.planetRadiusKm,
    airTopKm: EARTH_AIR.atmosphereTopKm,
    bandSwing: frame.band.swing,
    bandDriftTiles: frame.band.driftTiles,
    bandSize: band.size,
    bandCellKm: BAND_CELL_KM,
    bandTiles: BAND_TILES,
    strandGain: frame.sheet.strandGain,
    brightness: frame.sheet.brightness,
    ovalCentre: ovalFrames.map((oval) => [...oval.centre, 0] as const),
    ovalEast: ovalFrames.map((oval) => [...oval.east, 0] as const),
    ovalNorth: ovalFrames.map((oval) => [...oval.north, 0] as const),
  };
}
