import type { SimBufferKey } from './SimBufferKey';

/** Byte size of each sim buffer; key order is allocation order. */
export type SimBufferBytes = Readonly<Record<SimBufferKey, number>>;
