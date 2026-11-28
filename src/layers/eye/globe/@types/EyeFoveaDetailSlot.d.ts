/** The fovea's capillary map (shaders/eye/retina.wesl `foveaDetailMap`), one texture for every draw
 * that reads it (the retina and the OCT patch's top), fetched on the first ask. */
export type EyeFoveaDetailSlot = {
  /** The map, or until it lands a 1-texel stand-in with no lines; a draw rebinds when it changes. */
  readonly texture: () => GPUTexture;
  /** True while its fetch is on its way (the shot hook waits on it). */
  readonly loading: () => boolean;
  readonly destroy: () => void;
};
