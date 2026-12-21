import type { Resourced } from '../../../../../@types/rendering/Resourced';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import type { FieldFrameTextures } from '../@types/FieldFrameTextures';
import { FIELD_SPLAT_LAYOUT } from '../layouts/fieldSplatLayout';

/** One instanced quad per emission component of the primary field, from record `first` (the probe isolates a reservation's range). */
export const drawFieldSplat: DrawFn<
  GalaxyFieldDef,
  [ism: Resourced<IsmMapDef>, textures: FieldFrameTextures, count: number, first?: number]
> = (pass, field, ism, textures, count, first = 0) => {
  const { device, resources } = field;
  pass.setPipeline(field.pipelines.fieldSplat);
  pass.setBindGroup(
    0,
    bindGroup(device, FIELD_SPLAT_LAYOUT, {
      uniforms: resources.fieldUniforms,
      comps: ensureBufferBytes(device, resources.fieldComps, 0),
      // A filtered sample: the transmit target has the dust map's size, not this pass's.
      dustTransmitSmp: resources.dustMapSampler,
      dustTransmitTex: textures.dustTransmit,
      // Only fieldSplat's two stages import renorm.wesl.
      armCloudRenorm: ism.resources.armCloudRenorm,
      spurCloudRenorm: ism.resources.spurCloudRenorm,
    }),
  );
  pass.draw(6, count, 0, first);
};
