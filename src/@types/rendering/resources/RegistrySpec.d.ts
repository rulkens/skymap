/** An initially empty `Map` of `V`, for per-key GPU objects a job creates later (one entry per loaded catalog). `V` is phantom. */
export type RegistrySpec<V = unknown> = {
  readonly kind: 'registry';
  readonly label: string;
  readonly valueType?: V;
};
