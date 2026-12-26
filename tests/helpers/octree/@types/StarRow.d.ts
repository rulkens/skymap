/** A node row `[level, morton, childMask, firstRecord, ownCount, blobCount]`. */
export type StarRow = readonly [
  level: number,
  morton: number,
  childMask: number,
  firstRecord: number,
  ownCount: number,
  blobCount: number,
];
