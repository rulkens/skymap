import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { CubemapCaptureKey } from '../../../@types/rendering/CubemapCaptureKey';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../compositions/appCubemapCaptures';
import { pipelineReady } from '../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { prefilterCubeGgx } from '../../gpu/lib/prefilterCubeGgx';
import { PROBE_PREFILTER_PIPELINE } from '../../gpu/lib/prefilterCubeGgxPipelines';
import { subjectProbe } from './subjectProbe';

/**
 * what a capture row owes once its last face this frame
 * has submitted. A sky row owes nothing. A probe row's faces wrote only mip 0
 * of its subject's cube, and the mesh fragment reads specular by mip, so the
 * GGX prefilter fills the chain before the frame that samples it.
 */
export function finishCubemapCapture(
  key: CubemapCaptureKey,
  state: EngineState,
  device: GPUDevice,
  incomplete: boolean,
): void {
  if (APP_CUBEMAP_CAPTURE_REGISTRY[key].kind !== 'probe') return;
  const { cube } = subjectProbe(state);
  // The mesh upload started the prefilter compile. A capture that beat it, or drew a row still
  // compiling (`incomplete`), is wrong and the fragment reads the cube by mip: forget the stamp
  // so the next frame captures again, and vote `due` so a paused scene still wakes for it.
  if (incomplete || !pipelineReady(device, PROBE_PREFILTER_PIPELINE)) {
    const probe = state.cubemapCaptures.probe;
    if (probe.subject !== null) probe.refreshedAtMs.delete(probe.subject);
    probe.due = true;
    return;
  }
  prefilterCubeGgx(device, cube, PROBE_PREFILTER_PIPELINE);
}
