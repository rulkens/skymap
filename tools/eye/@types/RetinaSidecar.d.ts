/** The fields of the retina bake's sidecar (`retina_disc.json`, buildRetinaMap.py) the build reads. */
export type RetinaSidecar = {
  readonly centreMm: readonly [number, number, number];
  readonly edgePsiDeg: number;
  readonly material: {
    readonly decode: {
      readonly albedoScale: readonly [number, number, number];
      readonly dMax: number;
      readonly normalScale: number;
    };
    readonly constants: {
      readonly oxy: readonly [number, number, number];
      readonly deoxy: readonly [number, number, number];
    };
    readonly relief: {
      readonly pit: { readonly subject: number; readonly pitCentrePx: readonly [number, number] };
    };
  };
};
