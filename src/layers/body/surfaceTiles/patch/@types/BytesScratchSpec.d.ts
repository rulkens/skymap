import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';

/** A scratch that is a raw byte buffer (an `ArrayBuffer`), for data a typed view is laid over. */
export type BytesScratchSpec = ScratchSpec<{ readonly bytes: number }>;
