/** The live component records (base64 of the f32 bytes) with the counts, segments and renorm scales that locate and scale them. */
export type FieldCensusRecords = {
  counts: { emission: number; primary: number; dust: number };
  segs: { label: string; first: number; count: number }[];
  emission: string;
  dust: string;
  hii: string;
  arm: { offset: number; count: number } | null;
  spur: { offset: number; count: number } | null;
  renorm: { dust: number; arm: number; spur: number };
};
