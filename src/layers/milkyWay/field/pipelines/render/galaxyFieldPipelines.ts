/**
 * The analytic field's seven render pipelines as data. All are `layout: 'auto'`,
 * which derives a bind-group layout from a pipeline's OWN vertex+fragment pair:
 * a binding two pipelines' modules disagree on (stage visibility) forces
 * separate module pairs per pipeline, since a mismatched entry list is a
 * validation error, not a no-op.
 */
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { DUST_TRANSMIT_LAYER_COUNT } from '../../data/dustTransmitRow';

import fieldSplatVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/vertex.wesl?static';
import fieldSplatFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/fragment.wesl?static';
import hiiSplatVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/vertex.wesl?static';
import hiiYoungFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/youngFragment.wesl?static';
import hiiErosionFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/erosionFragment.wesl?static';
import hiiExtrasFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/extrasFragment.wesl?static';
import dustMapVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/vertex.wesl?static';
import dustMapFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/fragment.wesl?static';
import dustTransmitVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/vertex.wesl?static';
import dustTransmitFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/fragment.wesl?static';
import dustPresentVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/vertex.wesl?static';
import dustPresentFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/fragment.wesl?static';

const FIELD_SPLAT_VS: ShaderSource = { label: 'galaxy:fieldSplat.vertex', code: fieldSplatVsWgsl };
const FIELD_SPLAT_FS: ShaderSource = {
  label: 'galaxy:fieldSplat.fragment',
  code: fieldSplatFsWgsl,
};
/** One vertex stage shared by every HII draw (young/shells/dig/extras). */
const HII_SPLAT_VS: ShaderSource = { label: 'galaxy:hiiSplat.vertex', code: hiiSplatVsWgsl };
const HII_YOUNG_FS: ShaderSource = {
  label: 'galaxy:hiiSplat.youngFragment',
  code: hiiYoungFsWgsl,
};
const HII_EROSION_FS: ShaderSource = {
  label: 'galaxy:hiiSplat.erosionFragment',
  code: hiiErosionFsWgsl,
};
const HII_EXTRAS_FS: ShaderSource = {
  label: 'galaxy:hiiSplat.extrasFragment',
  code: hiiExtrasFsWgsl,
};
const DUST_MAP_VS: ShaderSource = { label: 'galaxy:dustMap.vertex', code: dustMapVsWgsl };
const DUST_MAP_FS: ShaderSource = { label: 'galaxy:dustMap.fragment', code: dustMapFsWgsl };
const DUST_TRANSMIT_VS: ShaderSource = {
  label: 'galaxy:dustTransmit.vertex',
  code: dustTransmitVsWgsl,
};
const DUST_TRANSMIT_FS: ShaderSource = {
  label: 'galaxy:dustTransmit.fragment',
  code: dustTransmitFsWgsl,
};
const DUST_PRESENT_VS: ShaderSource = {
  label: 'galaxy:dustPresent.vertex',
  code: dustPresentVsWgsl,
};
const DUST_PRESENT_FS: ShaderSource = {
  label: 'galaxy:dustPresent.fragment',
  code: dustPresentFsWgsl,
};

export function fieldSplatPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:fieldSplatPipe',
    layout: 'auto',
    vertex: { module: FIELD_SPLAT_VS, entryPoint: 'vs' },
    fragment: {
      module: FIELD_SPLAT_FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}

function hiiPipeline(
  label: string,
  fragment: ShaderSource,
  hdrFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label,
    layout: 'auto',
    vertex: { module: HII_SPLAT_VS, entryPoint: 'vs' },
    fragment: {
      module: fragment,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}

export const hiiYoungPipeline = (hdrFormat: GPUTextureFormat): RenderPipelineSpec =>
  hiiPipeline('galaxy:hiiYoungPipe', HII_YOUNG_FS, hdrFormat);

/** Serves both the 'shells' and 'dig' tiers. */
export const hiiErosionPipeline = (hdrFormat: GPUTextureFormat): RenderPipelineSpec =>
  hiiPipeline('galaxy:hiiErosionPipe', HII_EROSION_FS, hdrFormat);

export const hiiExtrasPipeline = (hdrFormat: GPUTextureFormat): RenderPipelineSpec =>
  hiiPipeline('galaxy:hiiExtrasPipe', HII_EXTRAS_FS, hdrFormat);

/** One instanced quad per primary dust component, accumulating four depth-sliced optical depths. */
export function dustMapPipeline(dustMapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustMapPipe',
    layout: 'auto',
    vertex: { module: DUST_MAP_VS, entryPoint: 'vs' },
    fragment: {
      module: DUST_MAP_FS,
      entryPoint: 'fs',
      targets: [{ format: dustMapFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}

/** A fullscreen triangle over the dust map, one attachment per layer of the transmit target. */
export function dustTransmitPipeline(dustMapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustTransmitPipe',
    layout: 'auto',
    vertex: { module: DUST_TRANSMIT_VS, entryPoint: 'vs' },
    fragment: {
      module: DUST_TRANSMIT_FS,
      entryPoint: 'fs',
      targets: Array.from({ length: DUST_TRANSMIT_LAYER_COUNT }, () => ({ format: dustMapFormat })),
    },
    primitive: { topology: 'triangle-list' },
  };
}

/** The "JWST" dust view: no blend, it is the only draw into a freshly cleared target. */
export function dustPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustPresentPipe',
    layout: 'auto',
    vertex: { module: DUST_PRESENT_VS, entryPoint: 'vs' },
    fragment: { module: DUST_PRESENT_FS, entryPoint: 'fs', targets: [{ format: hdrFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
