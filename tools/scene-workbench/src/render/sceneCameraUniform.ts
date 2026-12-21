/**
 * createSceneCameraUniform — the SceneCamera uniform every scene renderer's
 * pipeline layout binds at group 0: buffer, layout, bind group, and the
 * per-frame write. Device-lifetime: `Viewport` builds it once after
 * `initGpu` resolves and disposes it only on unmount, never per group switch.
 */
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { SceneCameraView } from './sceneCameraView';
import { SCENE_CAMERA_BYTES, writeSceneCamera } from './writeSceneCamera';
import { gpuBuffer } from '../../../../src/services/gpu/resources/gpuBuffer';

/** Group 0 of every scene pipeline; only the vertex stages read `cam`. */
export const SCENE_CAMERA_LAYOUT = bindGroupLayoutSpec('scene-camera-layout', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);

export type SceneCameraUniform = {
  readonly bindGroup: GPUBindGroup;
  write(view: SceneCameraView, pointSizePx: number, splatScale: number, opacityScale: number): void;
  dispose(): void;
};

export function createSceneCameraUniform(device: GPUDevice): SceneCameraUniform {
  const buffer = gpuBuffer(
    device,
    'scene-camera',
    GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    SCENE_CAMERA_BYTES,
  );
  const scratch = new Float32Array(SCENE_CAMERA_BYTES / 4);
  const bindGroup = device.createBindGroup({
    label: 'scene-camera',
    layout: bindGroupLayout(device, SCENE_CAMERA_LAYOUT),
    entries: [{ binding: 0, resource: { buffer } }],
  });

  return {
    bindGroup,
    write(view, pointSizePx, splatScale, opacityScale): void {
      writeSceneCamera(scratch, view, pointSizePx, splatScale, opacityScale);
      device.queue.writeBuffer(buffer, 0, scratch);
    },
    dispose(): void {
      buffer.destroy();
    },
  };
}
