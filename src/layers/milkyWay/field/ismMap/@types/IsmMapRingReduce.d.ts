import type { DispatchSurvivorSumInput } from './DispatchSurvivorSumInput';
import type { DispatchFluxWeightSumInput } from './DispatchFluxWeightSumInput';

export type IsmMapRingReduce = {
  /** Encodes into the CALLER's encoder, no submit here: the one-encoder-one-submit contract of `IsmMapOutput`'s encode*Pass methods. */
  dispatchRingMeans(enc: GPUCommandEncoder): void;
  /**
   * Same no-submit contract. Must be encoded AFTER the `placeDust` dispatch
   * that filled `input.massBuffer` for THIS rebuild, in the same submit: pass
   * ordering is what makes it read fresh data. Writes `dustRenormBuffer[0]`.
   */
  dispatchSurvivorSum(enc: GPUCommandEncoder, input: DispatchSurvivorSumInput): void;
  /** `dustRenorm` (dustMap/fragment.wesl binding 14): the Larson massPerR2 scale, read_write here, read-only there; the CPU never learns the value. */
  readonly dustRenormBuffer: GPUBuffer;
  /** Debug-only: maps `dustRenormBuffer[0]` back to the CPU for the probe; no production caller. */
  readDustRenormScale(): Promise<number>;
  /** `ringReduce.wesl`'s `csArmCloudFluxWeightSum`, under `dispatchSurvivorSum`'s contract. Writes `armCloudRenormBuffer[0]`. */
  dispatchArmCloudFluxWeightSum(enc: GPUCommandEncoder, input: DispatchFluxWeightSumInput): void;
  /** `armCloudRenorm` (fieldSplat/renorm.wesl binding 15) — the reciprocal weightSum scale, read_write here, read-only there. */
  readonly armCloudRenormBuffer: GPUBuffer;
  /** Debug-only twin of `readDustRenormScale`. */
  readArmCloudRenormScale(): Promise<number>;
  /** The spur-cloud twin of `dispatchArmCloudFluxWeightSum` — same shape, `csArmSpurFluxWeightSum`. */
  dispatchArmSpurFluxWeightSum(enc: GPUCommandEncoder, input: DispatchFluxWeightSumInput): void;
  /** `spurCloudRenorm` (fieldSplat/renorm.wesl binding 16) — the spur-cloud twin of `armCloudRenormBuffer`. */
  readonly spurCloudRenormBuffer: GPUBuffer;
  /** Debug-only twin of `readArmCloudRenormScale`. */
  readArmSpurRenormScale(): Promise<number>;
  dispose(): void;
};
