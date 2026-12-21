import type { AtmosphereBundle } from '../@types/AtmosphereBundle';
import {
  MULTI_SCATTER_LUT_SIZE,
  LUT_WORKGROUP_SIZE,
  TRANSMITTANCE_LUT_SIZE,
} from '../data/lutSizes';

/**
 * One body's transmittance THEN multi-scatter, in the caller's encoder: the compute-pass
 * boundary is the barrier WebGPU inserts between the two (multi-scatter samples transmittance).
 */
export function encodeAtmosphereLutBake(
  encoder: GPUCommandEncoder,
  bundle: AtmosphereBundle,
  transmittance: GPUComputePipeline,
  multiScatter: GPUComputePipeline,
): void {
  const transmittancePass = encoder.beginComputePass({ label: 'atmosphere-transmittance-pass' });
  transmittancePass.setPipeline(transmittance);
  transmittancePass.setBindGroup(0, bundle.transmittanceBindGroup);
  transmittancePass.dispatchWorkgroups(
    Math.ceil(TRANSMITTANCE_LUT_SIZE[0] / LUT_WORKGROUP_SIZE),
    Math.ceil(TRANSMITTANCE_LUT_SIZE[1] / LUT_WORKGROUP_SIZE),
  );
  transmittancePass.end();

  const multiScatterPass = encoder.beginComputePass({ label: 'atmosphere-multiscatter-pass' });
  multiScatterPass.setPipeline(multiScatter);
  multiScatterPass.setBindGroup(0, bundle.multiScatterBindGroup);
  multiScatterPass.dispatchWorkgroups(MULTI_SCATTER_LUT_SIZE[0], MULTI_SCATTER_LUT_SIZE[1]);
  multiScatterPass.end();
}
