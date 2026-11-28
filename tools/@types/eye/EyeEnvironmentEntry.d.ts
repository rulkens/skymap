/** One row of `environments.json` as `bakeEnvironments.py` writes it; only the fields the build reads. */
export type EyeEnvironmentEntry = {
  readonly id: string;
  /** File names relative to the index's own folder. */
  readonly files: {
    readonly cube: string;
    readonly meta: string;
    readonly preview: string;
  };
};
