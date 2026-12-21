import type { AuroraBand } from '../../band/@types/AuroraBand';
import type { AuroraFrame } from './AuroraFrame';

export type AuroraRenderer = {
  /** Takes a baked band over, destroying the one held; null only frees. Nothing draws without one. */
  setBand(band: AuroraBand | null): void;
  draw(pass: GPURenderPassEncoder, frame: AuroraFrame): void;
  destroy(): void;
};
