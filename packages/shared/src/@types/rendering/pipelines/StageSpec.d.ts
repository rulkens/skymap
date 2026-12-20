import type { ShaderSource } from './ShaderSource';

/** One programmable stage: the module, its entry point and override constants. */
export type StageSpec = {
  readonly module: ShaderSource;
  readonly entryPoint: string;
  readonly constants?: Readonly<Record<string, number>>;
};
