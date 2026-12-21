/**
 * createSceneCameraUniform — the SceneCamera uniform every scene renderer's
 * pipeline layout binds at group 0: buffer, layout, bind group, and the
 * per-frame write. Device-lifetime: `Viewport` builds it once after
 * `initGpu` resolves and disposes it only on unmount, never per group switch.
 */
import { SCENE_CAMERA_LAYOUT } from './layouts/sceneCameraLayout';
import type { SceneCameraView } from './sceneCameraView';
import { SCENE_CAMERA_BYTES, writeSceneCamera } from './writeSceneCamera';
import { bindGroup } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { gpuBuffer } from '../../../../src/services/gpu/resources/gpuBuffer';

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
  const group = bindGroup(device, SCENE_CAMERA_LAYOUT, { cam: buffer });

  return {
    bindGroup: group,
    write(view, pointSizePx, splatScale, opacityScale): void {
      writeSceneCamera(scratch, view, pointSizePx, splatScale, opacityScale);
      device.queue.writeBuffer(buffer, 0, scratch);
    },
    dispose(): void {
      buffer.destroy();
    },
  };
}
