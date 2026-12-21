/**
 * focusUniforms — bind-group layout for the FocusUniforms binding (focus mode).
 *
 * One spec; WebGPU accepts any layout with equal entries, the const keeps them
 * single-sourced. Every focus-aware pipeline lists it (points @group(3), impostor
 * disks @group(1), the pick pipeline), so the one shared focus bind group binds in all.
 *
 * VERTEX-stage (unlike fragment-stage FadeUniforms): the focus alpha folds into the
 * per-vertex intensity (points) or a forwarded per-instance `focusDim` (disks).
 */

import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const FOCUS_UNIFORMS_LAYOUT = bindGroupLayoutSpec('focusUniforms-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
