import type { FloatScratchRecord } from '../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../@types/rendering/resources/KeyedSpec';
import { keyed } from './keyed';
import { scratch } from './scratch';

/** Float scratches by capacity (the key is the capacity in floats, which is also the `make` argument), for a batch whose size is data-driven; none is freed, so a pool holds at most twice its largest batch. */
export function scratchPool(label: string): KeyedSpec<FloatScratchRecord, number> {
  return keyed(label, (key, floats: number) => ({
    words: scratch(`${label}-${key}`, { floats }),
  }));
}
