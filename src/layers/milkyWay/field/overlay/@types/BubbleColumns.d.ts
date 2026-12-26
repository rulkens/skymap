/** The bubble overlay's instances, one column per `bubblePresent/vertex.wesl` attribute, `count` rows: `centerAndRadius` 4 numbers a row, `kind` 1 (0 relic, 1 cavity). */
export type BubbleColumns = {
  readonly count: number;
  readonly centerAndRadius: Float32Array;
  readonly kind: Float32Array;
};
