import type { McpmParams } from '../../@types/sim/McpmParams';
import type { McpmStep } from '../../@types/sim/McpmStep';
import { TRACE_WINDOW_STEP_FIELD } from './traceWindowStepField.constant';
import { UNIFORM_BYTES } from './uniformBytes.constant';

const DEG_TO_RAD = Math.PI / 180;

/**
 * writeMcpmUniforms — io.wesl's McpmUniforms, field by field. This is the Mpc → voxel /
 * degrees → radians boundary: the shaders never see either human unit.
 */
export function writeMcpmUniforms(device: GPUDevice, step: McpmStep, params: McpmParams): void {
  const { box } = step;
  const uniforms = new ArrayBuffer(UNIFORM_BYTES);
  const f32 = new Float32Array(uniforms);
  const i32 = new Int32Array(uniforms);
  const u32 = new Uint32Array(uniforms);
  f32[0] = params.senseSpreadDeg * DEG_TO_RAD;
  f32[1] = params.senseDistanceMpc / box.voxelSizeMpc;
  f32[2] = params.turnAngleDeg * DEG_TO_RAD;
  f32[3] = params.moveDistanceMpc / box.voxelSizeMpc;
  f32[4] = params.depositValue;
  f32[5] = params.persistence;
  f32[6] = 0; // centerAttraction — pinned to 0 by the fork (main.cpp:805)
  i32[7] = box.dims[0];
  i32[8] = box.dims[1];
  i32[9] = box.dims[2];
  f32[10] = params.sharpness;
  f32[11] = params.normalizationFactor;
  i32[12] = step.nDataPoints;
  i32[13] = step.nAgents;
  i32[14] = step.iteration;
  u32[TRACE_WINDOW_STEP_FIELD] = step.traceWindowStep;
  device.queue.writeBuffer(step.uniformBuffer, 0, uniforms);
}
