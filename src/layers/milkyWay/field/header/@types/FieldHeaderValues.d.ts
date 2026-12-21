/** `FieldUniforms`' lanes, one vec4 per struct field; `fieldHeaderValues` builds it and `writeUniformBuffer` places it. */
export type FieldHeaderValues = {
  readonly eye: readonly [number, number, number, number];
  readonly camRight: readonly [number, number, number, number];
  readonly camUp: readonly [number, number, number, number];
  readonly camFwd: readonly [number, number, number, number];
  readonly frustum: readonly [number, number, number, number];
  readonly counts: readonly [number, number, number, number];
  readonly counts2: readonly [number, number, number, number];
  readonly dustExtinction: readonly [number, number, number, number];
  readonly dustNoise: readonly [number, number, number, number];
  readonly dustSlices: readonly [number, number, number, number];
  readonly debugView: readonly [number, number, number, number];
  readonly ismMapChannels: readonly [number, number, number, number];
  readonly bubbleView: readonly [number, number, number, number];
  readonly dustDetail: readonly [number, number, number, number];
  readonly dustCarve: readonly [number, number, number, number];
  readonly youngStars: readonly [number, number, number, number];
  readonly perf: readonly [number, number, number, number];
};
