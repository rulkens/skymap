/** One step of `cachedBindGroup`'s trie: the next resource's node, and the group once the chain ends here. */
export type BindGroupCacheNode = {
  readonly next: WeakMap<object, BindGroupCacheNode>;
  group?: GPUBindGroup;
};
