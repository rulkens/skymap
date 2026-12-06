/** What a host builds its regions from: the shared device and one row per field it may host. */
export type DetailRegionHostDeps<Id extends string> = {
  readonly device: GPUDevice;
  readonly requestRender: () => void;
  readonly rows: readonly { readonly id: Id; readonly binBaseName: string }[];
  /** The sink each field's region lends its texture to. */
  readonly attachOf: (id: Id) => (texture: GPUTexture | null) => void;
};
