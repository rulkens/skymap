import type { DustMap } from './DustMap';

/** The pixels of one galaxy: its photo, decoded, and its column map. */
export type TraceImages = {
  readonly photoUrl: string;
  readonly width: number;
  readonly height: number;
  /** The photo at most 2000 px wide, for resampling. */
  readonly pixels: ImageData;
  readonly dust: DustMap | null;
};
