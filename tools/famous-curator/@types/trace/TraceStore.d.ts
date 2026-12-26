import type { createTraceStore } from '../../ui/store/createTraceStore';

export type TraceStore = ReturnType<typeof createTraceStore>['store'];
