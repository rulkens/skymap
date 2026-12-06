import type { ParsedRecord } from '../../parsers/common';

/** A_band / A_V for each of a record's five magnitude slots, in the band its source puts there. */
export type BandExtinctionPerAv = Readonly<
  Pick<ParsedRecord, 'magU' | 'magG' | 'magR' | 'magI' | 'magZ'>
>;
