import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { GalaxyPickDef } from '../../@types/GalaxyPickDef';
import type { GalaxyPointDrawSettings } from '../../@types/GalaxyPointDrawSettings';
import type { PickSourceDraw } from '../../@types/PickSourceDraw';
import type { Mat4 } from 'wgpu-matrix';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { writeGalaxyPointUniforms } from '../../utils/writeGalaxyPointUniforms';
import { GALAXY_PICK_LAYOUT } from '../layouts/galaxyPickLayout';

/**
 * The point half of the pick pass: `values` (`pickPointUniformValues`) into the renderer's own
 * buffer, then one draw per source the caller kept. `focusBindGroup` is the engine's shared
 * @group(3), so the pick sees the same focus state the visual pass does and a focused
 * structure's non-members are not hit-testable. 3 vertices per instance must stay in lockstep
 * with `drawGalaxyPoints`: both compile the same vertex shader, whose `triCorner` defines
 * corners for vertex_index 0..2 only.
 */
export const drawGalaxyPick: DrawFn<
  GalaxyPickDef,
  [
    sources: readonly PickSourceDraw[],
    viewProj: Mat4,
    viewportPx: readonly [number, number],
    values: Omit<GalaxyPointDrawSettings, 'focusBindGroup' | 'fadeOpacityOf' | 'viewSlot'>,
    focusBindGroup: GPUBindGroup,
  ]
> = (pass, pick, sources, viewProj, viewportPx, values, focusBindGroup) => {
  const { device, pipelines, resources } = pick;
  writeGalaxyPointUniforms(
    device,
    resources.uniforms,
    0,
    resources.scratch,
    viewProj,
    viewportPx,
    values,
    1,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, cachedBindGroup(device, GALAXY_PICK_LAYOUT, resources.uniforms));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, resources.dummyFade));
  pass.setBindGroup(3, focusBindGroup);
  for (const src of sources) {
    pass.setBindGroup(2, cachedBindGroup(device, SOURCE_UNIFORMS_LAYOUT, src.sourceBuffer));
    pass.setVertexBuffer(0, src.vertexBuffer);
    pass.draw(3, src.count);
  }
};
