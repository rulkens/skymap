import type { EngineGpuHandles } from './EngineGpuHandles';

// The 8 excluded fields are NOT Disposable / not GPU_HANDLE_ROWS rows — see
// the plan's "out of scope" section for why each is excluded (`memory`'s
// reasoning is on its `EngineGpuHandles` field doc).
// pickRenderer / pickProgram ARE covered (rows constructed from wireInput.ts,
// not initGpu.ts — see the "in scope, later phase" note).
export type GpuHandleKey = Exclude<
  keyof EngineGpuHandles,
  'fontAtlases' | 'uiCtx' | 'timingService' | 'memory'
>;
