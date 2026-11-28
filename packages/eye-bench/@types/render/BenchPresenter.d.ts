import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';

/** The bench's HDR scene target and its tone-mapped copy to the canvas. */
export type BenchPresenter = {
  /** Reallocates the scene targets when the canvas's pixel size changed; a no-op otherwise. */
  readonly resize: (width: number, height: number) => void;
  /** Begins the cleared, multisampled scene pass the eye draws into. */
  readonly beginScene: (
    encoder: GPUCommandEncoder,
    timestampWrites: GPURenderPassTimestampWrites | undefined,
  ) => GPURenderPassEncoder;
  /** The app's bloom on the resolved scene, folded back into it before `present`, as the app's
   * frame folds it into `hdr` ahead of the tone map. */
  readonly bloom: (
    encoder: GPUCommandEncoder,
    settings: Pick<BloomSettings, 'threshold' | 'strength'>,
    timestampWrites: GPURenderPassTimestampWrites | undefined,
  ) => void;
  /** Tone-maps the resolved scene (scaled by 2^`exposureEv`) onto the canvas, then lets `drawOverlay` draw over it in the same pass. */
  readonly present: (
    encoder: GPUCommandEncoder,
    exposureEv: number,
    drawOverlay: ((pass: GPURenderPassEncoder) => void) | undefined,
    timestampWrites: GPURenderPassTimestampWrites | undefined,
  ) => void;
  /** The format overlays drawn in the present pass must target: the swap chain's sRGB view. */
  readonly overlayFormat: GPUTextureFormat;
};
