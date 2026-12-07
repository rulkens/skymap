/** What one frame at a pose wrote: every 68-float header by buffer label and every draw `[vertexCount, instanceCount, firstInstance]` by pass label. */
export type FieldCensusPoseCapture = {
  headers: Record<string, number[]>;
  draws: Record<string, number[][]>;
  gpu: { arm: number | null; spur: number | null } | null;
};
