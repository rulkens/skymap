import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { Renderer } from '../../../../../../@types/rendering/Renderer';
import type { GalaxyFieldOverlays } from '../../../@types/GalaxyFieldOverlays';
import type { GalaxyFieldDef } from '../../../@types/GalaxyFieldDef';
import type { IsmMapDef } from '../../../ismMap/@types/IsmMapDef';
import { ismTexture } from '../../../ismMap/resident/utils/ismTexture';
import type { FieldOverlayDef } from '../../@types/FieldOverlayDef';
import { BUBBLE_PRESENT_LAYOUT } from '../layouts/bubblePresentLayout';
import { ISM_MAP_PRESENT_LAYOUT } from '../layouts/ismMapPresentLayout';
import { ORIENTATION_PRESENT_LAYOUT } from '../layouts/orientationPresentLayout';

/**
 * The three overlays, straight into the tool's open scene pass at full resolution: read as data
 * rather than glow, so no offscreen. All blend additively with whatever the composites added.
 * Bind groups are built per call; the tool draws a handful a frame at most.
 */
export const drawFieldOverlay: DrawFn<
  FieldOverlayDef,
  [field: Renderer<GalaxyFieldDef>, ism: Renderer<IsmMapDef>, overlays: GalaxyFieldOverlays]
> = (pass, overlay, field, ism, overlays) => {
  const { device, pipelines } = overlay;
  const { fieldUniforms } = field.resources;
  const { mapGrid, mapSampler, ringMeans } = ism.resources;
  if (overlays.ismMap) {
    pass.setPipeline(pipelines.ismMapPresent);
    pass.setBindGroup(
      0,
      bindGroup(device, ISM_MAP_PRESENT_LAYOUT, {
        uniforms: fieldUniforms,
        ismMapTex: ismTexture(ism, 'map'),
        ismMapSmp: mapSampler,
        grid: mapGrid,
        ringMeans,
      }),
    );
    pass.draw(3);
  }
  if (overlays.orientation) {
    pass.setPipeline(pipelines.orientationPresent);
    pass.setBindGroup(
      0,
      bindGroup(device, ORIENTATION_PRESENT_LAYOUT, {
        uniforms: fieldUniforms,
        orientationTex: ismTexture(ism, 'orientation'),
        orientationSmp: mapSampler,
        grid: mapGrid,
      }),
    );
    pass.draw(3);
  }
  // Instanced, one camera-facing quad per placement, and independent of the other two: the
  // SF-event catalog is a second star-formation model, not another lens on the generator.
  if (overlays.bubbles) {
    pass.setPipeline(pipelines.bubblePresent);
    pass.setBindGroup(0, bindGroup(device, BUBBLE_PRESENT_LAYOUT, { uniforms: fieldUniforms }));
    pass.setVertexBuffer(0, overlays.bubbles.buf);
    pass.draw(6, overlays.bubbles.count);
  }
};
