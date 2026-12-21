import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** @group(0): `StarUniforms`. FRAGMENT too, for the pick fragment's `pickCode` read (starCatalog/pickFragment.wesl). */
export const STAR_CAMERA_LAYOUT = bindGroupLayoutSpec('star-catalog-camera-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
