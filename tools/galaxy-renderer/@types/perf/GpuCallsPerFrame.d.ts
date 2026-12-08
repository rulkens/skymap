/** GPU calls per frame by key: `submit`, `compute:<pass label>`, `render:<pass label>` (`GPU_COUNT_INIT_SCRIPT` writes them). */
export type GpuCallsPerFrame = Readonly<Record<string, number>>;
