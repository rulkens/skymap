import retinaFragmentCode from '../../../../../services/gpu/shaders/eye/retinaFragment.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { FOVEA_DETAIL_BINDING } from '../../data/retinaOct/foveaDetailBinding.constant';
import {
  EYE_RETINA_PATCH_RADIUS_MM,
  EYE_RETINA_PATCH_HOLE_INSET_MM,
} from '../../data/retinaOct/eyeRetinaPatchDisc.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { createRetinaPsiOfArc } from '../../utils/retinaOct/createRetinaPsiOfArc';
import { retinaMapConstants } from '../../utils/retinaMapConstants';

/** The retina, the bowl a cut opens to view, in its measured material (shaders/eye/retinaFragment.wesl),
 * both faces drawn; the decode constants arrive with the maps as pipeline overrides. While the OCT
 * patch draws, a second pipeline leaves it its disc. Its own group 1 holds the fovea's capillary map. */
export function createRetinaDraw({
  device,
  geometry,
  retinaMaterial: material,
  foveaDetail,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.retina;
  if (surfaces.length === 0) return { draw() {}, meshes: [], twoSided: true, destroy() {} };
  const constants = retinaMapConstants(material, geometry.surfaces);
  const detailLayout = device.createBindGroupLayout({
    label: 'eye-fovea-detail-layout',
    entries: [{ binding: FOVEA_DETAIL_BINDING, visibility: GPUShaderStage.FRAGMENT, texture: {} }],
  });
  let bound: GPUTexture | null = null;
  let detailGroup: GPUBindGroup | null = null;
  const detailGroupOf = (texture: GPUTexture): GPUBindGroup => {
    if (texture !== bound || detailGroup === null) {
      bound = texture;
      detailGroup = device.createBindGroup({
        label: 'eye-fovea-detail-group',
        layout: detailLayout,
        entries: [{ binding: FOVEA_DETAIL_BINDING, resource: texture.createView() }],
      });
    }
    return detailGroup;
  };
  const variant = { ownGroup: detailLayout };
  const holeArcMm = EYE_RETINA_PATCH_RADIUS_MM - EYE_RETINA_PATCH_HOLE_INSET_MM;
  const holePsiRad = createRetinaPsiOfArc(holeArcMm)(holeArcMm);
  const whole = pipeline('eye-retina', retinaFragmentCode, constants, 'none', undefined, variant);
  const holed = pipeline(
    'eye-retina-holed',
    retinaFragmentCode,
    { ...constants, PATCH_HOLE: 1, PATCH_HOLE_PSI_RAD: holePsiRad },
    'none',
    undefined,
    variant,
  );
  const mesh = uploadMesh('eye-retina', mergeMeshParts(surfaces));
  // The see-through window's twins (tissueWindow.wesl) blend, and are built on first use.
  const seeThrough: { whole?: GPURenderPipeline; holed?: GPURenderPipeline } = {};
  const seeThroughOf = (patch: boolean): GPURenderPipeline =>
    pipeline(
      patch ? 'eye-retina-holed-see-through' : 'eye-retina-see-through',
      retinaFragmentCode,
      {
        ...constants,
        ...(patch && { PATCH_HOLE: 1, PATCH_HOLE_PSI_RAD: holePsiRad }),
        WINDOW_PASS: 1,
      },
      'none',
      undefined,
      { ...variant, blended: true },
    );
  // CANDIDATE: the screen door's opaque twins (`EyeTissueWindow.screenDoor`), built on first use.
  const screenDoor: { whole?: GPURenderPipeline; holed?: GPURenderPipeline } = {};
  const screenDoorOf = (patch: boolean): GPURenderPipeline =>
    pipeline(
      patch ? 'eye-retina-holed-screen-door' : 'eye-retina-screen-door',
      retinaFragmentCode,
      { ...constants, ...(patch && { PATCH_HOLE: 1, PATCH_HOLE_PSI_RAD: holePsiRad }) },
      'none',
      undefined,
      { ...variant, screenDoor: true },
    );
  return {
    draw(pass, { subLayers, tissueWindow }) {
      pass.setBindGroup(1, detailGroupOf(foveaDetail.texture()));
      const pipelineOf = !tissueWindow?.screenDoor
        ? subLayers.retinaLayers
          ? holed
          : whole
        : subLayers.retinaLayers
          ? (screenDoor.holed ??= screenDoorOf(true))
          : (screenDoor.whole ??= screenDoorOf(false));
      drawEyeMesh(pass, pipelineOf, mesh);
    },
    drawSeeThrough(pass, { subLayers }, sections) {
      if (sections) return;
      pass.setBindGroup(1, detailGroupOf(foveaDetail.texture()));
      const pipelineOf = subLayers.retinaLayers
        ? (seeThrough.holed ??= seeThroughOf(true))
        : (seeThrough.whole ??= seeThroughOf(false));
      drawEyeMesh(pass, pipelineOf, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    destroy() {
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
