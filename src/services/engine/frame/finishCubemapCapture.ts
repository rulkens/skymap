import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { CubemapCaptureKey } from '../../../@types/rendering/CubemapCaptureKey';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../compositions/appCubemapCaptures';
import { pipelineReady } from '../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { prefilterCubeGgx } from '../../gpu/lib/prefilterCubeGgx';
import { PROBE_PREFILTER_PIPELINE } from '../../gpu/lib/prefilterCubeGgxPipelines';
import type { SkyCaptureKey } from '../../../@types/rendering/SkyCaptureKey';
import { subjectProbe } from './subjectProbe';

/**
 * what a capture row owes once its last face this frame
 * has submitted. A sky row owes nothing unless a face drew past a compiling row (`incomplete`):
 * its bake record is forgotten, so the next frame sweeps again. A probe row's faces wrote only mip 0
 * of its subject's cube, and the mesh fragment reads specular by mip, so the
 * GGX prefilter fills the chain before the frame that samples it.
 */
export function finishCubemapCapture(
  key: CubemapCaptureKey,
  state: EngineState,
  device: GPUDevice,
  incomplete: boolean,
): void {
  if (APP_CUBEMAP_CAPTURE_REGISTRY[key].kind !== 'probe') {
    // `scheduleSkyCaptures` stamped the bake when it scheduled the faces, before they drew.
    if (incomplete) {
      const sky = state.cubemapCaptures[key as SkyCaptureKey];
      sky.bakedSettings = null;
      sky.bakedContentVersion = null;
      sky.lastBakeAtMs = null;
    }
    return;
  }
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
