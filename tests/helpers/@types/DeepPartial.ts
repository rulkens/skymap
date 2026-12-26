// A fixture stubs only what the code under test reads, so every level may be partial: object fields,
// collection values and what a stub function or promise yields. Buffers stay whole.
export type DeepPartial<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => DeepPartial<R>
  : T extends ReadonlyMap<infer K, infer V>
    ? ReadonlyMap<K extends string ? string : K, DeepPartial<V>>
    : T extends ReadonlySet<infer U>
      ? ReadonlySet<DeepPartial<U>>
      : T extends Promise<infer U>
        ? Promise<DeepPartial<U>>
        : T extends ArrayBufferView | ArrayBuffer
          ? T
          : T extends readonly unknown[]
            ? { [K in keyof T]: DeepPartial<T[K]> }
            : T extends object
              ? { [K in keyof T]?: DeepPartial<T[K]> }
              : T;
