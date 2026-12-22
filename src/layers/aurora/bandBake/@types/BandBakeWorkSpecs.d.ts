import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { TextureSpec } from '../../../../@types/rendering/resources/TextureSpec';

/** One bake's scratch, but for the pressure levels and the indexed uniforms. */
export type BandBakeWorkSpecs = {
  /** The line points as the fluid carries them: each fine step reads one and writes the other. */
  pointsA: StorageBufferSpec;
  pointsB: StorageBufferSpec;
  bandVelocityA: StorageBufferSpec;
  bandVelocityB: StorageBufferSpec;
  fineVelocityA: StorageBufferSpec;
  fineVelocityB: StorageBufferSpec;
  /** The jump flood over the line points: each cell's seed, then its nearest point. */
  seeds: StorageBufferSpec;
  nearestA: StorageBufferSpec;
  nearestB: StorageBufferSpec;
  /** What the fine fluid is carried by, and the band's flow on its grid. */
  carrier: StorageBufferSpec;
  background: StorageBufferSpec;
  /** A fine step's velocity carried back, and corrected. */
  returned: StorageBufferSpec;
  fixed: StorageBufferSpec;
  /** A and B ping-pong; the other two hold a step's dye carried on and back. */
  dyeA: StorageBufferSpec;
  dyeB: StorageBufferSpec;
  dyeCarried: StorageBufferSpec;
  dyeReturned: StorageBufferSpec;
  /** Every stage's dye and vorticity, which the footprint is made from. */
  snapshots: StorageBufferSpec;
  reachedA: StorageBufferSpec;
  reachedB: StorageBufferSpec;
  strokes: TextureSpec;
};
