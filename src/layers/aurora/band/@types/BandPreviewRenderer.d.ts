import type { AuroraBand } from './AuroraBand';
import type { BandPreviewFrame } from './BandPreviewFrame';

export type BandPreviewRenderer = {
  /** The band drawn from now on; it stays its owner's. Null before that owner frees it. */
  setBand(band: AuroraBand | null): void;
  draw(pass: GPURenderPassEncoder, frame: BandPreviewFrame): void;
  destroy(): void;
};
