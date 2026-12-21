import type { BuildPointInterleavedBufferInput } from '../@types/BuildPointInterleavedBufferInput';
import type { BuildPointInterleavedBufferResult } from '../@types/BuildPointInterleavedBufferResult';
import { cloneGalaxyCatalogForTransfer } from '../../records/data/galaxyCatalogTransfer';
import { runDisposableWorker } from '../../../../utils/worker/runDisposableWorker';

// The bake runs off-thread to dodge a 10 s main-thread freeze on .bin arrival.
// Node-only tests can't resolve `?worker`; they inject a `BuildRunner` instead.
import BuildPointBufferWorker from '../render/buildPointInterleavedBuffer.worker?worker';

/**
 * The default `BuildRunner`: one worker per call, because parallel catalog fetches resolve in
 * unpredictable order and spawn cost (a few ms) is dwarfed by the 1-4 s bake. The cloud is
 * copied before transfer, since transferring detaches the original buffers the picker and
 * InfoCard still read (~50 ms for 100 MB, versus a multi-second structured clone).
 */
export function bakePointBufferInWorker(
  input: BuildPointInterleavedBufferInput,
): Promise<BuildPointInterleavedBufferResult> {
  const { copy, transfer } = cloneGalaxyCatalogForTransfer(input.cloud);
  return runDisposableWorker<BuildPointInterleavedBufferInput, BuildPointInterleavedBufferResult>(
    BuildPointBufferWorker,
    { ...input, cloud: copy },
    transfer,
    'point-bake',
  );
}
