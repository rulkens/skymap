import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { TraceEvent } from './@types/TraceEvent';

/** Write `events` as a DevTools-loadable trace file at `file`; returns its absolute path. */
export function writeTrace(file: string, events: readonly TraceEvent[]): string {
  const out = resolve(file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ traceEvents: events }));
  return out;
}
