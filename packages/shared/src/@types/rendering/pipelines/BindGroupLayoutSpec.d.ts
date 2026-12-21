/** Only `bindGroupLayoutSpec()` and `bindGroupLayoutOf()` make one, so every layout has a single source of entries. */
export type BindGroupLayoutSpec = {
  readonly label: string;
  readonly entries: readonly GPUBindGroupLayoutEntry[];
  readonly __brand: 'BindGroupLayoutSpec';
};
