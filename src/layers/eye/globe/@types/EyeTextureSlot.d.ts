/** One of the eye's optional textures (the fovea's capillaries, the muscles' detail, the OCT scan),
 * fetched on the first ask (`createEyeTextureSlot`). */
export type EyeTextureSlot = {
  /** The texture, or until it lands (or when it never does) its 1-texel stand-in; a draw rebinds
   * when it changes. */
  readonly texture: () => GPUTexture;
  /** True while its fetch is on its way, retries included (the shot hook waits on it). */
  readonly loading: () => boolean;
  /** Aborts a fetch in flight and destroys the texture and the stand-in. */
  readonly destroy: () => void;
};
