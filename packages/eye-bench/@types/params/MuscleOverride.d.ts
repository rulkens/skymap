/** The muscle fragment's WGSL `override` a slider sets (shaders/eye/muscleFragment.wesl), and the
 * constant its value makes; absent `of` passes the value as it is. */
export type MuscleOverride = {
  readonly name: string;
  readonly of?: (value: number) => number;
};
