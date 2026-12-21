import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import { HII_TARGET_PIPELINE } from '../../data/hiiTierDraw.constants';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import { FIELD_VOLUME_SAMPLER } from '../../volumes/render/samplers/fieldVolumeSampler';
import type { FieldFrameTextures } from '../@types/FieldFrameTextures';
import type { HiiSplatDraw } from '../@types/HiiSplatDraw';
import { HII_EROSION_LAYOUT } from '../layouts/hiiErosionLayout';
import { HII_EXTRAS_LAYOUT } from '../layouts/hiiExtrasLayout';
import { HII_YOUNG_LAYOUT } from '../layouts/hiiYoungLayout';

/**
 * One HII target's splat over its span of the shared `hiiComps`. `first` selects the span with
 * no shader change, since `@builtin(instance_index)` includes the offset. A stale plan draws
 * zero instances, which still clears the target. Each target binds the subset its shader reads.
 */
export const drawHiiSplat: DrawFn<
  GalaxyFieldDef,
  [ism: Resourced<IsmMapDef>, textures: FieldFrameTextures, draw: HiiSplatDraw]
> = (pass, field, ism, textures, { id, first, count }) => {
  const { device, resources } = field;
  const volumeSampler = sampler(device, FIELD_VOLUME_SAMPLER);
  const { mapGrid } = ism.resources;
  const { dustMapSampler } = resources;
  const hii = ensureBufferBytes(device, resources.hiiComps, 0);
  pass.setPipeline(field.pipelines[HII_TARGET_PIPELINE[id]]);
  if (id === 'extras') {
    pass.setBindGroup(
      0,
      cachedBindGroup(
        device,
        HII_EXTRAS_LAYOUT,
        resources.hiiUniforms,
        hii,
        mapGrid,
        dustMapSampler,
        textures.cartesian,
        textures.dustNoise,
        volumeSampler,
        dustMapSampler,
        textures.dustTransmit,
        textures.starGrain,
        volumeSampler,
        textures.warpNoise,
        volumeSampler,
      ),
    );
  } else if (id === 'young') {
    pass.setBindGroup(
      0,
      cachedBindGroup(
        device,
        HII_YOUNG_LAYOUT,
        resources.youngUniforms,
        hii,
        mapGrid,
        dustMapSampler,
        textures.cartesian,
        dustMapSampler,
        textures.dustTransmit,
        textures.starGrain,
        volumeSampler,
        textures.warpNoise,
        volumeSampler,
      ),
    );
  } else {
    pass.setBindGroup(
      0,
      cachedBindGroup(
        device,
        HII_EROSION_LAYOUT,
        id === 'shells' ? resources.shellsUniforms : resources.digUniforms,
        hii,
        textures.dustNoise,
        volumeSampler,
        dustMapSampler,
        textures.dustTransmit,
      ),
    );
  }
  pass.draw(6, count, 0, first);
};
