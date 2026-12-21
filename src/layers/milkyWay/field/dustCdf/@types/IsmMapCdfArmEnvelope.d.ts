/**
 * `ismMapDustCdfScan.wesl`'s `armEnvelopeBuf`: `buildArmProximityEnvelope`'s closure output as
 * data, one array per field of the shader's `IsmMapCdfArmEnvelopeEntry`. Ring-major
 * (`ring * armCount + arm`), so each array is `rings * armCount` long.
 */
export type IsmMapCdfArmEnvelope = {
  readonly ridgeAngle: Float32Array;
  readonly weight: Float32Array;
  readonly invSigma: Float32Array;
};
