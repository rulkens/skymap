/** The two CDF tables: dust's channel-weighted one and the DIG veil's arm-biased one. Separate buffers, since each tier's placement runs on its own row and one shared table would let the second scan overwrite the first's input. */
export type PlacementScanKey = 'dust' | 'dig';
