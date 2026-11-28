/** `oct-<id>.json`, the geometry buildRetinaOct.py writes beside its two `.npy` files. */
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
};
