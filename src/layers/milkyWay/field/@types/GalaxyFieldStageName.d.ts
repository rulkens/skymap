/** The rows of `GALAXY_FIELD_STAGES` — the analytic field's effect graph. */
export type GalaxyFieldStageName =
  | 'ismMap'
  | 'scan:dust'
  | 'scan:dig'
  | 'upload:field'
  | 'upload:hii'
  | 'bake:starGrain'
  | 'orientation:tex'
  | 'orientation:data'
  | 'place:dust'
  | 'place:spur'
  | 'place:arm'
  | 'place:dig';
