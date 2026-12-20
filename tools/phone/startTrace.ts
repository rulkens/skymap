import { delay } from '../utils/async/delay';
import type { CdpClient } from './@types/CdpClient';
import type { TraceEvent } from './@types/TraceEvent';

const COMPLETE_TIMEOUT_MS = 60_000;

/**
 * Start a `Tracing` session on the tab; the returned `stop` ends it and
 * resolves with every event once the browser has streamed them all. Start
 * before navigating to trace a load.
 */
export async function startTrace(
  client: CdpClient,
  sessionId: string,
  categories: readonly string[],
): Promise<() => Promise<TraceEvent[]>> {
  const events: TraceEvent[] = [];
  let complete = (): void => {};
  const completed = new Promise<void>((done) => (complete = done));
  client.onEvent(({ method, params, sessionId: from }) => {
    if (from !== sessionId) return;
    if (method === 'Tracing.dataCollected') events.push(...(params.value as TraceEvent[]));
    if (method === 'Tracing.tracingComplete') complete();
  });
  await client.call(
    'Tracing.start',
    {
      transferMode: 'ReportEvents',
      traceConfig: { recordMode: 'recordContinuously', includedCategories: categories },
    },
    sessionId,
  );
  return async () => {
    await client.call('Tracing.end', {}, sessionId);
    await Promise.race([
      completed,
      delay(COMPLETE_TIMEOUT_MS).then(() => {
        throw new Error(`trace data still streaming after ${COMPLETE_TIMEOUT_MS} ms`);
      }),
    ]);
    return events;
  };
}
