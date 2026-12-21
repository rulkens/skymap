import type { IsmMapCdfScanGrid } from '../../dustCdf/@types/IsmMapCdfScanGrid';
import type { IsmMapCdfWeightTable } from '../../dustCdf/@types/IsmMapCdfWeightTable';
import type { PlacementScanKey } from './PlacementScanKey';

/** One tier's CDF scan: which table to fill, the map to scan, and how to weight it. */
export type CdfScanDispatchInput = {
  readonly key: PlacementScanKey;
  readonly ismMapTexture: GPUTexture;
  readonly grid: IsmMapCdfScanGrid;
  readonly weights: IsmMapCdfWeightTable;
  /** Always bound, whether the weight table's branch reads it or not: the shader references it statically. */
  readonly ringMeansBuffer: GPUBuffer;
};
