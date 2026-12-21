import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import { HII_TARGET_PIPELINE } from '../../data/hiiTierDraw.constants';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import { FIELD_VOLUME_SAMPLER } from '../../volumes/render/samplers/fieldVolumeSampler';
import { STAR_GRAIN_SAMPLER } from '../../volumes/render/samplers/starGrainSampler';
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
  const starGrainSampler = sampler(device, STAR_GRAIN_SAMPLER);
  const { mapGrid } = ism.resources;
  const { dustMapSampler } = resources;
  const hii = ensureBufferBytes(device, resources.hiiComps, 0);
  pass.setPipeline(field.pipelines[HII_TARGET_PIPELINE[id]]);
  if (id === 'extras') {
    pass.setBindGroup(
      0,
      bindGroup(device, HII_EXTRAS_LAYOUT, {
        uniforms: resources.hiiUniforms,
        comps: hii,
        grid: mapGrid,
        ismCartesianSmp: dustMapSampler,
        ismCartesianTex: textures.cartesian,
        dustNoiseTex: textures.dustNoise,
        dustNoiseSmp: volumeSampler,
        dustTransmitSmp: dustMapSampler,
        dustTransmitTex: textures.dustTransmit,
        starGrainTex: textures.starGrain,
        starGrainSmp: starGrainSampler,
        warpNoiseTex: textures.warpNoise,
        warpNoiseSmp: volumeSampler,
      }),
    );
  } else if (id === 'young') {
    pass.setBindGroup(
      0,
      bindGroup(device, HII_YOUNG_LAYOUT, {
        uniforms: resources.youngUniforms,
        comps: hii,
        grid: mapGrid,
        ismCartesianSmp: dustMapSampler,
        ismCartesianTex: textures.cartesian,
        dustTransmitSmp: dustMapSampler,
        dustTransmitTex: textures.dustTransmit,
        starGrainTex: textures.starGrain,
        starGrainSmp: starGrainSampler,
        warpNoiseTex: textures.warpNoise,
        warpNoiseSmp: volumeSampler,
      }),
    );
  } else {
    pass.setBindGroup(
      0,
      bindGroup(device, HII_EROSION_LAYOUT, {
        uniforms: id === 'shells' ? resources.shellsUniforms : resources.digUniforms,
        comps: hii,
        dustNoiseTex: textures.dustNoise,
        dustNoiseSmp: volumeSampler,
        dustTransmitSmp: dustMapSampler,
        dustTransmitTex: textures.dustTransmit,
      }),
    );
  }
  pass.draw(6, count, 0, first);
};
