import { rmSync } from 'node:fs';
import { PHONE_PATHS } from './PHONE_PATHS';
import type { PhoneArgs } from './@types/PhoneArgs';
import { pageTargetsOnOrigins } from './pageTargetsOnOrigins';
import { readLastTarget } from './readLastTarget';
import { withDevtoolsForward } from './withDevtoolsForward';

const TIMEOUT_MS = 10_000;

/**
 * Close the tool's last tab, or with `--origin` every page tab on those origins.
 * Tabs of any other origin are the owner's browsing and are never touched.
 *
 * Tabs are listed and closed over the DevTools HTTP endpoints, not CDP: on
 * Android `Target.getTargets` returns only the live tabs (2 of 49 measured), so
 * it would miss every background tab that `/json/list` still names.
 */
export async function closeCommand(args: PhoneArgs): Promise<void> {
  await withDevtoolsForward(async (port) => {
    const base = `http://localhost:${port}`;
    const get = (path: string): Promise<Response> =>
      fetch(`${base}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const tabs = (await (await get('/json/list')).json()) as {
      id: string;
      type: string;
      url: string;
    }[];
    const last = readLastTarget();
    const doomed =
      args.origins.length > 0
        ? pageTargetsOnOrigins(tabs, args.origins)
        : tabs.filter((t) => t.type === 'page' && t.id === last);
    let closed = 0;
    for (const t of doomed) {
      const res = await get(`/json/close/${t.id}`).catch(() => undefined);
      if (res?.ok) closed++;
      else console.error(`phone: could not close tab ${t.id}`);
      if (t.id === last) rmSync(PHONE_PATHS.target, { force: true });
    }
    console.log(`closed ${closed} tab${closed === 1 ? '' : 's'}`);
    for (const t of doomed) console.log(`  ${t.url}`);
  });
}
