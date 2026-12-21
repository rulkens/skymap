import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { delay } from '../utils/async/delay';
import { LOAD_MARKS_SCRIPT } from '../utils/browser/loadMarksScript';
import type { BootEventParams } from './@types/BootEventParams';
import type { DataRequest } from './@types/DataRequest';
import type { PhoneArgs } from './@types/PhoneArgs';
import { attachPhoneTab } from './attachPhoneTab';
import { closePhoneTab } from './closePhoneTab';
import { appUrl } from '../utils/browser/appUrl';
import { loadUrl } from './loadUrl';
import { longestFrameGap } from './longestFrameGap';
import { PHONE_PATHS } from './PHONE_PATHS';
import { readLoadMark } from './readLoadMark';
import { serverOrigin } from './serverOrigin';
import { startTrace } from './startTrace';
import { tabulateDataRequests } from './tabulateDataRequests';
import { withPhone } from './withPhone';
import { writeTrace } from './writeTrace';

const DEFAULT_FOR_MS = 20_000;
// No `firstFrame`: the page script records it, but on the phone it read 1.1 s or 5.5 s on identical loads.
const MILESTONES = ['fcp', 'mounted', 'ctaReady', 'loaded'];
// Sampled JS stacks and the GPU process's Dawn threads: the flame chart of a cold load.
const TRACE_CATEGORIES = [
  '-*',
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-devtools.timeline.stack',
  'disabled-by-default-v8.cpu_profiler',
  'v8.execute',
  'blink.user_timing',
  'loading',
  'toplevel',
  'gpu',
  'disabled-by-default-gpu.dawn',
];

const seconds = (ms: number | undefined): string =>
  ms === undefined ? '-' : (ms / 1000).toFixed(2);

/**
 * Cold-load a fresh tab (origin storage and cache cleared, cache off) and
 * report when it got going and where it froze, in seconds since the document
 * request. Marks come back as `console.debug('[loadmark]', …)` events, never
 * `Runtime.evaluate`, which hangs on the phone. Request times use the phone's
 * monotonic clock and frame times its wall clock against the document's
 * `wallTime`; mixing in this machine's clock gave nonsense.
 */
export async function bootCommand(args: PhoneArgs): Promise<void> {
  const origin = serverOrigin(args);
  await withPhone(async (client) => {
    const tab = await attachPhoneTab(client, undefined);
    try {
      const s = tab.sessionId;
      const requests = new Map<string, DataRequest>();
      const marks = new Map<string, number>();
      const frames: { wallMs: number; jpeg: Buffer }[] = [];
      let docMonoMs: number | undefined;
      let docWallMs: number | undefined;
      client.onEvent(({ method, params, sessionId }) => {
        if (sessionId !== s) return;
        const p = params as BootEventParams;
        const request = requests.get(p.requestId);
        if (method === 'Network.requestWillBeSent') {
          const startMs = p.timestamp * 1000;
          if (
            docMonoMs === undefined &&
            p.type === 'Document' &&
            p.request.url.startsWith(origin)
          ) {
            docMonoMs = startMs;
            docWallMs = p.wallTime * 1000;
          }
          requests.set(p.requestId, { url: p.request.url, startMs });
        } else if (method === 'Network.responseReceived' && request) {
          request.status = p.response.status;
          request.mimeType = p.response.mimeType;
        } else if (method === 'Network.loadingFinished' && request) {
          request.endMs = p.timestamp * 1000;
          request.bytes = p.encodedDataLength;
        } else if (method === 'Network.loadingFailed' && request) {
          request.endMs = p.timestamp * 1000;
          request.failed = p.errorText;
        } else if (method === 'Runtime.consoleAPICalled') {
          const mark = readLoadMark(p.args);
          if (mark !== undefined && !marks.has(mark[0])) marks.set(mark[0], mark[1]);
        } else if (method === 'Page.screencastFrame') {
          frames.push({ wallMs: p.metadata.timestamp * 1000, jpeg: Buffer.from(p.data, 'base64') });
          void client
            .call('Page.screencastFrameAck', { sessionId: p.sessionId }, s)
            .catch(() => {});
        }
      });
      await client.call('Network.enable', {}, s);
      await client.call('Runtime.enable', {}, s);
      await client.call('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }, s);
      await client.call('Network.clearBrowserCache', {}, s);
      await client.call('Network.setCacheDisabled', { cacheDisabled: true }, s);
      await client.call('Page.addScriptToEvaluateOnNewDocument', { source: LOAD_MARKS_SCRIPT }, s);
      await client.call(
        'Page.startScreencast',
        { format: 'jpeg', quality: 40, maxWidth: 360, everyNthFrame: 1 },
        s,
      );
      const stopTrace = args.trace ? await startTrace(client, s, TRACE_CATEGORIES) : undefined;
      await loadUrl(client, s, appUrl(origin, args.link ?? { search: '', hash: '' }));
      await delay(args.forMs ?? DEFAULT_FOR_MS);
      await client.call('Page.stopScreencast', {}, s).catch(() => {});
      const events = await stopTrace?.();
      if (docMonoMs === undefined || docWallMs === undefined)
        throw new Error(`no document request to ${origin} was seen`);
      const t0 = docMonoMs;
      const wall0 = docWallMs;

      const dir = join(PHONE_PATHS.boot, new Date().toISOString().replace(/[:.]/g, '-'));
      mkdirSync(dir, { recursive: true });
      const filmstrip = frames
        .map((f) => ({ jpeg: f.jpeg, ms: f.wallMs - wall0 }))
        .filter((f) => f.ms >= 0);
      for (const f of filmstrip)
        writeFileSync(join(dir, `${seconds(f.ms).padStart(5, '0')}s.jpg`), f.jpeg);
      const timeline = [...requests.values()]
        .filter((r) => r.url.startsWith('http') && r.startMs !== undefined)
        .sort((a, b) => (a.startMs as number) - (b.startMs as number))
        .map((r) => {
          const kb = ((r.bytes ?? 0) / 1e3).toFixed(0).padStart(7);
          const end = r.endMs === undefined ? '...' : seconds(r.endMs - t0);
          const outcome = r.failed ?? r.status ?? 'pending';
          return `${seconds((r.startMs as number) - t0).padStart(6)} -> ${end.padStart(6)}  ${String(outcome).padEnd(4)} ${kb} kB  ${r.url}`;
        });
      writeFileSync(join(dir, 'requests.txt'), `${timeline.join('\n')}\n`);

      console.log('milestones (s since document request):');
      for (const m of MILESTONES) console.log(`  ${m.padEnd(9)} ${seconds(marks.get(m))}`);
      const gap = longestFrameGap(filmstrip.map((f) => f.ms));
      console.log(
        gap === undefined
          ? 'freeze: fewer than 2 frames, nothing to measure'
          : `freeze: longest gap between frames ${seconds(gap.lengthMs)} s, from ${seconds(gap.startMs)} s (${filmstrip.length} frames)`,
      );
      console.log('requests by dir (count, MB, first start -> last end in s):');
      const rel = (ms: number | undefined): string => seconds(ms === undefined ? ms : ms - t0);
      for (const row of tabulateDataRequests(
        [...requests.values()].filter((r) => r.url.startsWith('http')),
        'all',
      )) {
        const span = `${rel(row.firstStartMs)} -> ${rel(row.lastEndMs)}`;
        const mb = (row.bytes / 1e6).toFixed(1).padStart(6);
        console.log(
          `  ${String(row.count).padStart(5)}  ${mb} MB  ${span.padEnd(15)} ${row.dir} ${row.outcome}`,
        );
      }
      console.log(`filmstrip and requests.txt: ${dir}`);
      if (events !== undefined) {
        console.log(`trace: ${writeTrace(join(dir, 'trace.json'), events)}`);
        console.log(
          'open in DevTools Performance -> Load profile, or ui.perfetto.dev for the GPU process threads',
        );
      }
    } finally {
      // The outputs are on disk; a left-behind tab per run piled up on the phone.
      await closePhoneTab(client, tab.targetId);
    }
  });
}
