import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../../../@types/rendering/RendererDef';
import type { GrowableBufferSpec } from '../../../../../../@types/rendering/resources/GrowableBufferSpec';
import type { KeyedSpec } from '../../../../../../@types/rendering/resources/KeyedSpec';
import type { ReadbackBufferSpec } from '../../../../../../@types/rendering/resources/ReadbackBufferSpec';
import type { StorageBufferSpec } from '../../../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The GPU placement of the field's dust, arm-cloud, spur-cloud and DIG tiers, and the CDF scans
 * the dust and DIG tiers sample. The scan tables (3 MB each) and the probe's staging are keyed,
 * so a field that is off holds neither.
 */
export type PlacementDef = RendererDef<
  Record<
    | 'ringScan'
    | 'fold'
    | 'apply'
    | 'placeDust'
    | 'placeSpurCloud'
    | 'placeArmCloud'
    | 'placeDigVeil',
    ComputePipelineSpec
  >,
  {
    dustParams: UniformBufferSpec;
    spurParams: UniformBufferSpec;
    armParams: UniformBufferSpec;
    digParams: UniformBufferSpec;
    /** Per-slot dust mass (one f32 a slot): written by \`dispatchPlaceDust\`, read by the survivor sum in the same submit. */
    dustMass: StorageBufferSpec;
    /** Per-slot arm-cloud flux weights: written by \`dispatchPlaceArmCloud\`, summed into the renorm scale in the same submit. */
    armFlux: StorageBufferSpec;
    /** Per-slot spur-cloud flux weights: written by \`dispatchPlaceSpurCloud\`, summed into the renorm scale in the same submit. */
    spurFlux: StorageBufferSpec;
    /** Per-arm pick-weight table: rewritten whole by \`dispatchPlaceArmCloud\`, regrown when the arm count rises. */
    armRecords: GrowableBufferSpec;
    /** Per-spur pick-weight table: rewritten whole by \`dispatchPlaceSpurCloud\`, regrown when the spur count rises. */
    spurRecords: GrowableBufferSpec;
    /** CDF tables (~3 MB a tier) for the dust and DIG tiers: filled by \`dispatchCdfScan\`, freed on field-off. */
    scans: KeyedSpec<{
      params: UniformBufferSpec;
      prefix: StorageBufferSpec;
      ringTotals: StorageBufferSpec;
      armEnvelope: StorageBufferSpec;
      dummyArmEnvelope: StorageBufferSpec;
    }>;
    /** Probe-only CPU copies of each tier's output: allocated by the first readback job, freed on field-off. */
    staging: KeyedSpec<{ buffer: ReadbackBufferSpec }>;
  }
>;
