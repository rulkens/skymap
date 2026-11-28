/** `oct-<id>.json`, the geometry buildRetinaOct.py writes beside its three `.npy` files. */
export type RetinaOctDerived = {
  readonly subject: number;
  readonly bscans: number;
  readonly ascans: number;
  readonly scanRows: number;
  readonly bmFlatRow: number;
  readonly depth: number;
  readonly crop: number;
  readonly vitreousCode: number;
  readonly thickestRows: number;
  readonly boundarySmoothPx: number;
  readonly denoise: string;
  /** Each flow map's slab, as [top, bottom] boundary indices. */
  readonly flowSlabs: readonly (readonly [number, number])[];
  readonly flow: string;
  readonly flowTails: string;
};
