import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SampledDepthSceneOcclusion } from '../../../../../../@types/rendering/SampledDepthSceneOcclusion';
import type { SelectionRingDef } from '../../@types/SelectionRingDef';
import type { SelectionRingHalo } from '../../@types/SelectionRingHalo';
import VERTEX from '../../../../shaders/selectionRing/vertex.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  OCCLUSION_COVERAGE_LAYOUT,
  createOcclusionCoverageBindGroup,
} from '../../../labels/occlusionCoverageGroup';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SELECTION_RING_LAYOUT } from '../layouts/selectionRingLayout';

const { CameraUniforms, SelectionRingUniforms } = VERTEX.structs;
const CAMERA_SCRATCH = new Float32Array(CameraUniforms.uniform.size / 4);
const SELECTION_SCRATCH = new Float32Array(SelectionRingUniforms.uniform.size / 4);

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
  writeUniforms(CameraUniforms.uniform, CAMERA_SCRATCH, {
    viewProj,
    viewportPx: viewportSize,
    pxPerRad,
  });
  device.queue.writeBuffer(resources.camera, 0, CAMERA_SCRATCH);
  writeUniforms(SelectionRingUniforms.uniform, SELECTION_SCRATCH, halo);
  device.queue.writeBuffer(resources.selection, 0, SELECTION_SCRATCH);

  pass.setPipeline(scene ? pipelines.occlude : pipelines.plain);
  pass.setBindGroup(
    0,
    cachedBindGroup(device, SELECTION_RING_LAYOUT, resources.camera, resources.selection),
  );
  if (scene) {
    // Rebuilt per frame: the colour view is recreated on every render-target resize.
    pass.setBindGroup(
      OCCLUSION_COVERAGE_GROUP_INDEX,
      createOcclusionCoverageBindGroup(
        device,
        bindGroupLayout(device, OCCLUSION_COVERAGE_LAYOUT),
        scene,
        resources.depthFrame,
      ),
    );
  }
  pass.draw(6, 1, 0, 0);
};
