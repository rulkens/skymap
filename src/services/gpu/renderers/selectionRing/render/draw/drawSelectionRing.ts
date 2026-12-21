import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SampledDepthSceneOcclusion } from '../../../../../../@types/rendering/SampledDepthSceneOcclusion';
import type { SelectionRingDef } from '../../@types/SelectionRingDef';
import type { SelectionRingHalo } from '../../@types/SelectionRingHalo';
import VERTEX from '../../../../shaders/selectionRing/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  createOcclusionCoverageBindGroup,
} from '../../../labels/occlusionCoverageGroup';
import { SELECTION_RING_LAYOUT } from '../layouts/selectionRingLayout';

const { CameraUniforms, SelectionRingUniforms } = VERTEX.structs;

/**
 * Draw `halo` into the swap-chain pass. `scene` (this frame's coverage colour and sampled depth)
 * selects the occluded pipeline, attenuating the ring where bodies cover its subject; without it
 * the ring draws plain, a valid draw and not an occluded one with group 1 unbound.
 */
export const drawSelectionRing: DrawFn<
  SelectionRingDef,
  [
    viewProj: Float32Array,
    viewportSize: Vec2,
    pxPerRad: number,
    halo: SelectionRingHalo,
    scene?: SampledDepthSceneOcclusion,
  ]
> = (pass, ring, viewProj, viewportSize, pxPerRad, halo, scene) => {
  const { device, pipelines, resources } = ring;
  writeUniformBuffer(device, resources.camera, CameraUniforms.uniform, {
    viewProj,
    viewportPx: viewportSize,
    pxPerRad,
  });
  writeUniformBuffer(device, resources.selection, SelectionRingUniforms.uniform, halo);

  pass.setPipeline(scene ? pipelines.occlude : pipelines.plain);
  pass.setBindGroup(
    0,
    bindGroup(device, SELECTION_RING_LAYOUT, { cam: resources.camera, sel: resources.selection }),
  );
  if (scene) {
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      createOcclusionCoverageBindGroup(device, scene, resources.depthFrame),
    );
  }
  pass.draw(6, 1, 0, 0);
};
