import fragmentCode from '../../../../../services/gpu/shaders/eye/retinaLayersFragment.wesl?static';
import sectionFragmentCode from '../../../../../services/gpu/shaders/eye/retinaLayersSectionFragment.wesl?static';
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
import { FOVEA_DETAIL_BINDING } from '../../data/retinaOct/foveaDetailBinding.constant';
import { loadRetinaOctFlow } from '../../load/loadRetinaOctFlow';
import { loadRetinaOctVolume } from '../../load/loadRetinaOctVolume';
import { isCut } from '../../utils/cutFace/isCut';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { retinaMapConstants } from '../../utils/retinaMapConstants';
import { buildRetinaLayersMesh } from '../../utils/retinaOct/buildRetinaLayersMesh';

const CHANNELS = ['R', 'G', 'B'] as const;
const UM_PER_MM = 1000;
// The wall's radius of curvature at the back pole, the same both ways (an umbilic): the shader
// inverts the placement on this sphere, within 0.3 um of the ellipsoid over the patch.
const WALL_RADIUS_MM = RETINA_SEMI_AXIS_EQ_MM ** 2 / RETINA_SEMI_AXIS_Z_MM;

/** The retina's layers round the fovea from the OCT scan, a solid at true scale shaded from the
 * scan itself (shaders/eye/retinaLayersSurface.wesl): one two-sided draw, band codes on the
 * eye pipeline's third vertex buffer, the scan volume and its capillary flow maps in its own group
 * 1. Both (7-16 MB, 0.2 MB) are fetched on the first draw, so only a view that switches the
 * sub-layer on pays for them; until each lands a 1-texel stand-in is bound (flat bands, no vessels). */
export function createRetinaLayersDraw({
  device,
  geometry,
  retinaMaterial,
  retinaOct,
  foveaDetail,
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
  const { originPx, bmFlatRow } = oct.volume;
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
    BM_BELOW_WALL_MM: bmBelowWallMm,
    WALL_RADIUS_MM,
    WALL_CENTRE_Z_MM: RETINA_POLE_Z_MM + WALL_RADIUS_MM,
  };
  const scanLayout = device.createBindGroupLayout({
    label: 'eye-retina-oct-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '3d' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: FOVEA_DETAIL_BINDING, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const sampler = device.createSampler({
    label: 'eye-retina-oct-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  // 1-texel stand-ins until the loads land: the shader reads the volume's as "no scan" (flat
  // bands), the flow's zero as no vessels.
  const standIns = {
    volume: device.createTexture({
      label: 'eye-retina-oct-stand-in',
      size: [1, 1, 1],
      dimension: '3d',
      format: 'r8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING,
    }),
    flow: device.createTexture({
      label: 'eye-retina-oct-flow-stand-in',
      size: [1, 1],
      format: 'rg8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING,
    }),
  };
  const bound = { ...standIns };
  let boundDetail = foveaDetail.texture();
  const scanGroupOf = (): GPUBindGroup =>
    device.createBindGroup({
      label: 'eye-retina-oct-group',
      layout: scanLayout,
      entries: [
        { binding: 0, resource: bound.volume.createView({ dimension: '3d' }) },
        { binding: 1, resource: sampler },
        { binding: 2, resource: bound.flow.createView() },
        { binding: FOVEA_DETAIL_BINDING, resource: boundDetail.createView() },
      ],
    });
  let scanGroup = scanGroupOf();
  let loading: AbortController | null = null;
  let pending = 0;
  // One attempt each: a failed load keeps its stand-in rather than refetching every frame.
  const startLoading = (): AbortController => {
    const controller = new AbortController();
    const land = (slot: keyof typeof bound, load: Promise<GPUTexture>): void => {
      pending++;
      load.then(
        (texture) => {
          pending--;
          if (controller.signal.aborted) {
            texture.destroy(); // destroyed while the last write settled
            return;
          }
          bound[slot] = texture;
          scanGroup = scanGroupOf();
        },
        (error: unknown) => {
          pending--;
          if (!controller.signal.aborted) console.warn(`eye: retina OCT ${slot}`, error);
        },
      );
    };
    land('volume', loadRetinaOctVolume(device, oct, controller.signal));
    land('flow', loadRetinaOctFlow(device, oct, controller.signal));
    return controller;
  };
  // The faces at their own depth, then under a cut the sections it pulls forward: only those
  // write a depth, which is per pixel (retinaLayersFragment.wesl says why that matters).
  // The see-through window's twins (tissueWindow.wesl) blend, and are built on first use.
  const layersPipeline = (label: string, code: string, seeThrough = false) =>
    pipeline(
      label,
      code,
      seeThrough ? { ...constants, WINDOW_PASS: 1 } : constants,
      'none',
      vertexCode,
      { fibres: true, ownGroup: scanLayout, blended: seeThrough },
    );
  const surfacePipeline = layersPipeline('eye-retina-layers', fragmentCode);
  const sectionPipeline = layersPipeline('eye-retina-layers-sections', sectionFragmentCode);
  const seeThrough: { surface?: GPURenderPipeline; sections?: GPURenderPipeline } = {};
  const bindScan = (pass: GPURenderPassEncoder): void => {
    if (foveaDetail.texture() !== boundDetail) {
      boundDetail = foveaDetail.texture();
      scanGroup = scanGroupOf();
    }
    pass.setBindGroup(1, scanGroup);
    pass.setVertexBuffer(2, bandBuffer);
  };
  // CANDIDATE: the screen door's opaque twins (`EyeTissueWindow.screenDoor`), built on first use.
  const screenDoor: { surface?: GPURenderPipeline; sections?: GPURenderPipeline } = {};
  const screenDoorOf = (label: string, code: string) =>
    pipeline(label, code, constants, 'none', vertexCode, {
      fibres: true,
      ownGroup: scanLayout,
      screenDoor: true,
    });
  return {
    draw(pass, { clipPlane, tissueWindow }) {
      loading ??= startLoading();
      bindScan(pass);
      const door = tissueWindow?.screenDoor === true;
      drawEyeMesh(
        pass,
        door
          ? (screenDoor.surface ??= screenDoorOf('eye-retina-layers-screen-door', fragmentCode))
          : surfacePipeline,
        mesh,
      );
      if (!isCut(clipPlane)) return;
      drawEyeMesh(
        pass,
        door
          ? (screenDoor.sections ??= screenDoorOf(
              'eye-retina-layers-sections-screen-door',
              sectionFragmentCode,
            ))
          : sectionPipeline,
        mesh,
      );
    },
    drawSeeThrough(pass, { clipPlane }, sections) {
      if (sections && !isCut(clipPlane)) return;
      bindScan(pass);
      const pipelineOf = sections
        ? (seeThrough.sections ??= layersPipeline(
            'eye-retina-layers-sections-see-through',
            sectionFragmentCode,
            true,
          ))
        : (seeThrough.surface ??= layersPipeline(
            'eye-retina-layers-see-through',
            fragmentCode,
            true,
          ));
      drawEyeMesh(pass, pipelineOf, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    loading: () => loading !== null && pending > 0,
    destroy() {
      loading?.abort();
      for (const texture of new Set([...Object.values(bound), ...Object.values(standIns)])) {
        texture.destroy();
      }
      bandBuffer.destroy();
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
