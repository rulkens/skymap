/**
 * The analytic field's seven render pipelines and their group-0 layouts as
 * data. All share io.wesl's binding numbers, but each links only the bindings
 * its own stages import, so each pipeline gets its own entry list; visibility
 * is the stages that reach the binding (io.wesl's own doc has the contract).
 */
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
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

const VS = GPUShaderStage.VERTEX;
const FS = GPUShaderStage.FRAGMENT;
const VS_FS = VS | FS;

// Fragment-only entries; every texture here is sampled with a filtering sampler
// except the dust map, which is only textureLoaded.
const filteringSampler = (binding: number): GPUBindGroupLayoutEntry => ({
  binding,
  visibility: FS,
  sampler: { type: 'filtering' },
});
const floatTexture = (
  binding: number,
  viewDimension: GPUTextureViewDimension,
): GPUBindGroupLayoutEntry => ({
  binding,
  visibility: FS,
  texture: { sampleType: 'float', viewDimension },
});
const uniformsEntry = (visibility: GPUShaderStageFlags): GPUBindGroupLayoutEntry =>
  bufferEntry(0, visibility, 'uniform');
const compsEntry = bufferEntry(1, VS_FS, 'read-only-storage');
const dustTransmitEntries = [filteringSampler(6), floatTexture(17, '2d-array')];
const ismCartesianEntries = [
  bufferEntry(3, FS, 'uniform'),
  filteringSampler(7),
  floatTexture(8, '2d'),
];
const dustNoiseEntries = [floatTexture(4, '3d'), filteringSampler(5)];
const starGrainEntries = [
  floatTexture(10, '3d'),
  filteringSampler(11),
  floatTexture(12, '3d'),
  filteringSampler(13),
];

export const FIELD_SPLAT_LAYOUT = bindGroupLayoutSpec('galaxy-field-splat-bgl', [
  uniformsEntry(VS_FS),
  compsEntry,
  ...dustTransmitEntries,
  bufferEntry(15, VS_FS, 'read-only-storage'),
  bufferEntry(16, VS_FS, 'read-only-storage'),
]);
/** Young stars: the star-grain branch only, no ridged-noise term. */
export const HII_YOUNG_LAYOUT = bindGroupLayoutSpec('galaxy-hii-young-bgl', [
  uniformsEntry(VS_FS),
  compsEntry,
  ...ismCartesianEntries,
  ...dustTransmitEntries,
  ...starGrainEntries,
]);
/** Shells and dig: the ridged-noise term only. */
export const HII_EROSION_LAYOUT = bindGroupLayoutSpec('galaxy-hii-erosion-bgl', [
  uniformsEntry(VS_FS),
  compsEntry,
  ...dustNoiseEntries,
  ...dustTransmitEntries,
]);
/** Background extras' concatenated mixture imports both terms. */
export const HII_EXTRAS_LAYOUT = bindGroupLayoutSpec('galaxy-hii-extras-bgl', [
  uniformsEntry(VS_FS),
  compsEntry,
  ...ismCartesianEntries,
  ...dustNoiseEntries,
  ...dustTransmitEntries,
  ...starGrainEntries,
]);
export const DUST_MAP_LAYOUT = bindGroupLayoutSpec('galaxy-dust-map-bgl', [
  uniformsEntry(VS_FS),
  compsEntry,
  ...ismCartesianEntries,
  ...dustNoiseEntries,
  bufferEntry(14, FS, 'read-only-storage'),
]);
/** Dust transmit and present both read the dust map by `textureLoad` under a fragment-only uniform. */
export const DUST_MAP_READER_LAYOUT = bindGroupLayoutSpec('galaxy-dust-map-reader-bgl', [
  uniformsEntry(FS),
  { binding: 2, visibility: FS, texture: { sampleType: 'unfilterable-float' } },
]);

export function fieldSplatPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:fieldSplatPipe',
    layout: [FIELD_SPLAT_LAYOUT],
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
  layout: BindGroupLayoutSpec,
  fragment: ShaderSource,
  hdrFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label,
    layout: [layout],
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
  hiiPipeline('galaxy:hiiYoungPipe', HII_YOUNG_LAYOUT, HII_YOUNG_FS, hdrFormat);

/** Serves both the 'shells' and 'dig' tiers. */
export const hiiErosionPipeline = (hdrFormat: GPUTextureFormat): RenderPipelineSpec =>
  hiiPipeline('galaxy:hiiErosionPipe', HII_EROSION_LAYOUT, HII_EROSION_FS, hdrFormat);

export const hiiExtrasPipeline = (hdrFormat: GPUTextureFormat): RenderPipelineSpec =>
  hiiPipeline('galaxy:hiiExtrasPipe', HII_EXTRAS_LAYOUT, HII_EXTRAS_FS, hdrFormat);

/** One instanced quad per primary dust component, accumulating four depth-sliced optical depths. */
export function dustMapPipeline(dustMapFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:dustMapPipe',
    layout: [DUST_MAP_LAYOUT],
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
    layout: [DUST_MAP_READER_LAYOUT],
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
    layout: [DUST_MAP_READER_LAYOUT],
    vertex: { module: DUST_PRESENT_VS, entryPoint: 'vs' },
    fragment: { module: DUST_PRESENT_FS, entryPoint: 'fs', targets: [{ format: hdrFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
