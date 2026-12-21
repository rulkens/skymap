import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import { FIELD_VOLUME_SAMPLER } from '../../volumes/render/samplers/fieldVolumeSampler';
import type { FieldFrameTextures } from '../@types/FieldFrameTextures';
import { DUST_MAP_LAYOUT } from '../layouts/dustMapLayout';

/** The primary's dust slice into the dust map, additive. Zero instances only clear: Chrome warns on an empty draw, so it is skipped. */
export const drawFieldDustMap: DrawFn<
  GalaxyFieldDef,
  [ism: Resourced<IsmMapDef>, textures: FieldFrameTextures, count: number]
> = (pass, field, ism, textures, count) => {
  if (count <= 0) return;
  const { device, resources } = field;
  pass.setPipeline(field.pipelines.dustMap);
  pass.setBindGroup(
    0,
    bindGroup(device, DUST_MAP_LAYOUT, {
      uniforms: resources.fieldUniforms,
      comps: ensureBufferBytes(device, resources.fieldComps, 0),
      grid: ism.resources.mapGrid,
      ismCartesianSmp: resources.dustMapSampler,
      ismCartesianTex: textures.cartesian,
      dustNoiseTex: textures.dustNoise,
      dustNoiseSmp: sampler(device, FIELD_VOLUME_SAMPLER),
      // The Larson renorm scale: only dustMap/fragment imports it.
      dustRenorm: ism.resources.dustRenorm,
    }),
  );
  pass.draw(6, count);
};
