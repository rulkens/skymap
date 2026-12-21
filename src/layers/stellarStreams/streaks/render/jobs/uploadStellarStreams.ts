import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { StellarStreamsPayload } from '../../../catalog/@types/StellarStreamsPayload';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import { setDynamicBuffer } from '../../../../../services/gpu/resources/setDynamicBuffer';

/** Replace the particle buffer with `payload`'s records. */
export const uploadStellarStreams: JobFn<
  StellarStreamsDef,
  [payload: StellarStreamsPayload],
  void
> = ({ device, resources }, payload) => {
  setDynamicBuffer(device, resources.particles, payload.records);
  return Promise.resolve();
};
