import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsPayload } from '../../../catalog/@types/StellarStreamsPayload';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';

/** Replace the particle buffer with `payload`'s records. */
export const uploadStellarStreams: JobFn<
  StellarStreamsDef,
  [payload: StellarStreamsPayload],
  void
> = ({ device, resources }, payload) => {
  setBufferData(device, resources.particles, payload.records);
  return Promise.resolve();
};
