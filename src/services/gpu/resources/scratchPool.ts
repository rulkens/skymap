import type { FloatScratchRecord } from '../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../@types/rendering/resources/KeyedSpec';
import { keyed } from './keyed';
import { scratch } from './scratch';

/** Float scratches by capacity (the key, in floats), for a batch whose size is data-driven; none is freed, so a pool holds at most twice its largest batch. */
export function scratchPool(label: string): KeyedSpec<FloatScratchRecord> {
  return keyed(label, (floats) => ({
    words: scratch(`${label}-${floats}`, { floats: Number(floats) }),
  }));
}
