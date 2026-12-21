import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { aerialApplyEntries } from './aerialApplyEntries';
import { createAtmosphereLut } from './createAtmosphereLut';
import { skyViewBindGroup } from './skyViewBindGroup';

/**
 * Called once per frame with the live tier's sky-view LUT texel size; the only writer of
 * `resources.skyViewLut`. No-op when unchanged, otherwise every built bundle's `skyViewTex` is
 * recreated and each bind group holding its view is replaced or dropped. A bind group holds
 * the VIEW, so a stale one would point at a destroyed texture.
 */
export function resizeSkyViewLuts(
  atmosphere: Renderer<AtmosphereDef>,
  size: readonly [number, number],
): void {
  const { skyViewLut, bundles } = atmosphere.resources;
  if (size[0] === skyViewLut.size[0] && size[1] === skyViewLut.size[1]) return;
  skyViewLut.size = size;
  for (const [bodyId, bundle] of bundles) {
    bundle.skyViewTex.destroy();
    bundle.skyViewTex = createAtmosphereLut(
      atmosphere.device,
      `atmosphere-skyview-lut-${bodyId}`,
      size,
    );
    bundle.skyViewBindGroup = skyViewBindGroup(atmosphere, bodyId, bundle);
    // The shell's groups also bind a depth view only the draw knows: rebuilt at the next draw.
    bundle.shellBindGroup = null;
    bundle.probeBindGroup = null;
    bundle.aerial.applyEntries = aerialApplyEntries(atmosphere, bundle);
    bundle.aerial.applyGroup = null;
    bundle.aerial.probeSkyGroup = null;
  }
}
