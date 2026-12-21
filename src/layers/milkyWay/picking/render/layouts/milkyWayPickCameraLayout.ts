import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** @group(0) CameraUniforms: the same single-uniform shape the points pick pipeline declares. */
export const MILKY_WAY_PICK_CAMERA_LAYOUT = bindGroupLayoutSpec('milky-way-pick-camera-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
