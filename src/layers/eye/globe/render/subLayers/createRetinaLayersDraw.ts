import fragmentCode from '../../../../../services/gpu/shaders/eye/retinaLayersFragment.wesl?static';
import vertexCode from '../../../../../services/gpu/shaders/eye/vertexRetinaLayers.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_RETINA_OCT_BANDS } from '../../data/retinaOct/eyeRetinaOctBands.constant';
import {
  RETINA_POLE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
} from '../../data/retinaOct/eyeRetinaEllipsoid.constants';
import {
  EYE_RETINA_PATCH_BLEND_MM,
  EYE_RETINA_PATCH_RADIUS_MM,
  EYE_RETINA_PATCH_RIM_TUCK_MM,
} from '../../data/retinaOct/eyeRetinaPatchDisc.constants';
import { loadRetinaOctVolume } from '../../load/loadRetinaOctVolume';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { retinaMapConstants } from '../../utils/retinaMapConstants';
import { buildRetinaLayersMesh } from '../../utils/retinaOct/buildRetinaLayersMesh';

const CHANNELS = ['R', 'G', 'B'] as const;
const UM_PER_MM = 1000;
// The wall's radius of curvature at the back pole, the same both ways (an umbilic): the shader
// inverts the placement on this sphere, within 0.3 um of the ellipsoid over the patch.
const WALL_RADIUS_MM = RETINA_SEMI_AXIS_EQ_MM ** 2 / RETINA_SEMI_AXIS_Z_MM;

/** The retina's layers round the fovea from the OCT scan, a solid at true scale shaded from the
 * scan itself (shaders/eye/retinaLayersFragment.wesl): one two-sided draw, band codes on the
 * eye pipeline's third vertex buffer, the scan volume in its own group 1. The volume (7-16 MB) is
 * fetched on the first draw, so only a view that switches the sub-layer on pays for it; until it
 * lands a 1-texel stand-in is bound and the bands draw flat. */
export function createRetinaLayersDraw({
  device,
  geometry,
  retinaMaterial,
  retinaOct,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const { part, bands, bmBelowWallMm } = buildRetinaLayersMesh(
    retinaOct,
    EYE_RETINA_PATCH_RADIUS_MM,
    EYE_RETINA_PATCH_BLEND_MM,
    EYE_RETINA_PATCH_RIM_TUCK_MM,
  );
  const mesh = uploadMesh('eye-retina-layers', part);
  const bandBuffer = device.createBuffer({
    label: 'eye-retina-layers-bands',
    size: bands.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(bandBuffer, 0, bands);
  const { oct } = retinaOct;
  const { originPx, bmFlatRow, vitreousCode, valueRange } = oct.volume;
  // The rim reads the retina maps; the ora's override never reaches this entry point, and the
  // linker drops it, so passing it would fail pipeline creation.
  const { ORA_Z_MM: _ora, ...retinaMap } = retinaMapConstants(retinaMaterial, geometry.surfaces);
  const constants = {
    ...retinaMap,
    ...Object.fromEntries(
      EYE_RETINA_OCT_BANDS.flatMap(({ albedo }, band) =>
        albedo.map((value, channel) => [`BAND_${band}_${CHANNELS[channel]}`, value]),
      ),
    ),
    SCAN_PIT_X: oct.pitCentrePx[0] - originPx[0],
    SCAN_PIT_Y: oct.pitCentrePx[1] - originPx[1],
    SCAN_PX_MM: oct.umPerPx / UM_PER_MM,
    SCAN_ROW_MM: oct.umPerRow / UM_PER_MM,
    SCAN_BM_ROW: bmFlatRow,
    SCAN_VITREOUS_CODE: vitreousCode,
    SCAN_TOP_CODE: valueRange[1],
    BM_BELOW_WALL_MM: bmBelowWallMm,
    WALL_RADIUS_MM,
    WALL_CENTRE_Z_MM: RETINA_POLE_Z_MM + WALL_RADIUS_MM,
  };
  const scanLayout = device.createBindGroupLayout({
    label: 'eye-retina-oct-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '3d' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const sampler = device.createSampler({
    label: 'eye-retina-oct-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const standIn = device.createTexture({
    label: 'eye-retina-oct-stand-in',
    size: [1, 1, 1],
    dimension: '3d',
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  const scanGroupOf = (texture: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      label: 'eye-retina-oct-group',
      layout: scanLayout,
      entries: [
        { binding: 0, resource: texture.createView({ dimension: '3d' }) },
        { binding: 1, resource: sampler },
      ],
    });
  let scanGroup = scanGroupOf(standIn);
  let volume: GPUTexture | null = null;
  let loading: AbortController | null = null;
  let settled = false;
  // One attempt: a failed load keeps the flat bands rather than refetching every frame.
  const startLoading = (): AbortController => {
    const controller = new AbortController();
    loadRetinaOctVolume(device, oct, controller.signal).then(
      (texture) => {
        settled = true;
        if (controller.signal.aborted) {
          texture.destroy(); // destroyed while the last write settled
          return;
        }
        volume = texture;
        scanGroup = scanGroupOf(texture);
      },
      (error: unknown) => {
        settled = true;
        if (!controller.signal.aborted) console.warn('eye: retina OCT volume', error);
      },
    );
    return controller;
  };
  const layersPipeline = pipeline(
    'eye-retina-layers',
    fragmentCode,
    constants,
    'none',
    vertexCode,
    {
      fibres: true,
      ownGroup: scanLayout,
    },
  );
  return {
    draw(pass) {
      loading ??= startLoading();
      pass.setBindGroup(1, scanGroup);
      pass.setVertexBuffer(2, bandBuffer);
      drawEyeMesh(pass, layersPipeline, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    loading: () => loading !== null && !settled,
    destroy() {
      loading?.abort();
      volume?.destroy();
      standIn.destroy();
      bandBuffer.destroy();
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
