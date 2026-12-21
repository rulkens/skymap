import type { GalaxyFieldHost } from './GalaxyFieldHost';

/** The runtime's hold on the field host: it only creates and destroys, lazily. */
export type FieldHostSlot = {
  /**
   * Start creating on the first `true`, destroy on `false`; null until the creation lands. While on:
   * `host.setTuning(tuningFor(dust))` every call, then `ensureFresh`; returns
   * the live host, or null when off. The host's identity keys skip unchanged
   * sections, so re-tuning every frame is free.
   */
  sync(field: boolean, dust: boolean): GalaxyFieldHost | null;
  /** The live host without syncing it: what the frame row declares pipelines from. */
  readonly host: GalaxyFieldHost | null;
  /** True while a build is in flight; false once landed, failed or off. */
  readonly pending: boolean;
  destroy(): void;
};
