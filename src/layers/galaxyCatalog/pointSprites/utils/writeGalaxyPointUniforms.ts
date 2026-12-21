import type { Mat4 } from 'wgpu-matrix';
import type { GalaxyPointDrawSettings } from '../@types/GalaxyPointDrawSettings';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import { PROVENANCE_FILTER_CODE } from '../../provenance/data/provenanceFilter';
import { GALAXY_POINT_UNIFORM_LAYOUT } from '../data/galaxyPointUniformLayout.constants';

/**
 * Packs a `Uniforms` image for the visual pass (`pickPass` 0) or the pick pass
 * (1, which makes the shared vertex shader skip the visual-only culls that would make
 * disk-sized galaxies unpickable) and uploads it to `buffer` at `offset`. The Malmquist `apparentMagLimit`
 * and `schechter*` words are unused by the shader and stay zero.
 */
export function writeGalaxyPointUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  offset: number,
  viewProj: Mat4,
  viewportPx: readonly [number, number],
  settings: Omit<GalaxyPointDrawSettings, 'focusBindGroup' | 'fadeOpacityOf' | 'viewSlot'>,
  pickPass: 0 | 1,
): void {
  const { provenance } = settings;
  writeUniformBuffer(
    device,
    buffer,
    GALAXY_POINT_UNIFORM_LAYOUT,
    {
      cam: { viewProj, viewportPx, pxPerRad: settings.pxPerRad },
      selectedPacked: settings.selectedPacked,
      pointSizePx: settings.pointSizePx,
      brightness: settings.brightness,
      camPosWorld: settings.camPosWorld,
      pxPerRad: settings.pxPerRad,
      // Each axis a (highlight, filter) pair; the filter is a tri-state code, not a boolean.
      orientationHighlight: provenance.orientation.highlight ? 1 : 0,
      orientationFilter: PROVENANCE_FILTER_CODE[provenance.orientation.filter],
      sizeHighlight: provenance.size.highlight ? 1 : 0,
      sizeFilter: PROVENANCE_FILTER_CODE[provenance.size.filter],
      biasMode: settings.biasMode,
      absMagLimit: settings.absMagLimit,
      apparentMagLimit: 0,
      schechterMStar: 0,
      schechterAlpha: 0,
      schechterMLim: 0,
      schechterNRef: 0,
      depthFadeEnabled: settings.depthFadeEnabled ? 1 : 0,
      pxFadeStart: settings.pxFadeStart,
      pxFadeEnd: settings.pxFadeEnd,
      pickPass,
      galaxySbScale: settings.sbScale,
      galaxySbMax: settings.sbMax,
      galaxyFalloffStrength: settings.falloffStrength,
    },
    offset,
  );
}
