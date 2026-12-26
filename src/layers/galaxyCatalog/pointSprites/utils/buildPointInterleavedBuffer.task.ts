import { buildPointInterleavedBuffer } from '../render/buildPointInterleavedBuffer';

/**
 * Task for the point-cloud bake: ~10 s of CPU at full deck (~3.5 M galaxies) would otherwise
 * freeze the main thread as the UI comes up. The pool clones the cloud in, so the picker and
 * InfoCard keep reading the originals, and transfers the baked buffers back.
 */
export const pointBuffer = buildPointInterleavedBuffer;
