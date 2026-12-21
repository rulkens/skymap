import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { GalaxyFieldDef } from '../../@types/GalaxyFieldDef';
import type { FieldFrameTextures } from '../@types/FieldFrameTextures';
import { DUST_MAP_READER_LAYOUT } from '../layouts/dustMapReaderLayout';

/** The JWST dust view: a fullscreen triangle over the dust map's column. */
export const drawFieldDustPresent: DrawFn<GalaxyFieldDef, [textures: FieldFrameTextures]> = (
  pass,
  field,
  textures,
) => {
  pass.setPipeline(field.pipelines.dustPresent);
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
