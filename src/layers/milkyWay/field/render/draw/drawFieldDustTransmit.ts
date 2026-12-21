import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import type { FieldFrameTextures } from '../@types/FieldFrameTextures';
import { DUST_MAP_READER_LAYOUT } from '../layouts/dustMapReaderLayout';

/** The dust map's four optical depths as per-slice RGB attenuation; with no dust it writes 1 everywhere. */
export const drawFieldDustTransmit: DrawFn<GalaxyFieldDef, [textures: FieldFrameTextures]> = (
  pass,
  field,
  textures,
) => {
  pass.setPipeline(field.pipelines.dustTransmit);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      field.device,
      DUST_MAP_READER_LAYOUT,
      field.resources.fieldUniforms,
      textures.dustMap,
    ),
  );
  pass.draw(3);
};
