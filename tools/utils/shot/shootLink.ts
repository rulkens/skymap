import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Browser } from '@playwright/test';
import { bootHookedPage } from '../browser/bootHookedPage';
import { gateViteHmr } from '../browser/gateViteHmr';
import { wasReloaded } from '../browser/wasReloaded';
import { collectPageErrors } from '../browser/collectPageErrors';
import { dispatchActions } from '../browser/dispatchActions';
import { warnIfWrongCheckout } from '../browser/warnIfWrongCheckout';
import { readCanvas } from './readCanvas';
import { withTimeout } from '../async/withTimeout';
import { labelDeclutterActions } from '../capture/labelDeclutterActions';
import { SHOT_JPEG_QUALITY } from './SHOT_JPEG_QUALITY';
import type { CosmoMapWindow } from '../../../src/@types/automation/CosmoMapWindow';
import type { ShotLink } from '../../shot/@types/ShotLink';
import type { ShotOptions } from '../../shot/@types/ShotOptions';
import type { ShotOutcome } from '../../shot/@types/ShotOutcome';
import { appUrl } from '../browser/appUrl';

const TIMED_OUT = Symbol('timedOut');
/** Bounds the browser calls outside the settle race; Playwright never times them out. */
const BROWSER_CALL_TIMEOUT_MS = 20_000;

/**
 * shootLink — boot one deep link in its own context and screenshot whatever is
 * on screen. A subject that never resolves or a boot that throws still yields a
 * image: a picture of the failure is more useful to a reader than none. The boot
 * catches its own errors, so a rejection landing after the timer won is never
 * unhandled. Every other browser call is bounded too: a wedged GPU process left
 * them pending, and the run hung for hours.
 */
export async function shootLink(
  browser: Browser,
  base: string,
  link: ShotLink,
  opts: Pick<
    ShotOptions,
    'width' | 'height' | 'dpr' | 'hideUi' | 'hideLabels' | 'timeoutMs' | 'format'
  > & {
    outPath: string;
    // The mismatch is a property of the server, so the caller asks for it once.
    warnCheckout: boolean;
  },
): Promise<ShotOutcome> {
  const context = await withTimeout(
    browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: opts.dpr,
    }),
    BROWSER_CALL_TIMEOUT_MS,
    'opening a browser context',
  );
  try {
    const page = await withTimeout(context.newPage(), BROWSER_CALL_TIMEOUT_MS, 'opening a page');
    const pageErrors = collectPageErrors(page);
    const closeHmr = await gateViteHmr(page);
    const params = new URLSearchParams(link.search);
    if (opts.hideUi && !params.has('cinema')) params.set('cinema', '');
    const search = params.toString().replace(/=(&|$)/g, '$1');
    const url = appUrl(base, { search, hash: link.hash });

    let booted = false;
    const boot = (async (): Promise<string | null> => {
      try {
        await bootHookedPage(page, url);
        closeHmr();
        booted = true;
        if (opts.warnCheckout) await warnIfWrongCheckout(page);
        if (opts.hideLabels) {
          await dispatchActions(page, labelDeclutterActions());
        }
        // Waits out label fades too, which a single frame after the dispatch would still show.
        await page.evaluate(() => (window as unknown as CosmoMapWindow).__cosmomap!.settled());
        // A reload boots from the rewritten hash, so it would be another view.
        if (await wasReloaded(page)) throw new Error('the page reloaded after it booted');
        return null;
      } catch (err) {
        return (err instanceof Error ? err.message : String(err)).split('\n')[0] ?? '';
      }
    })();
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<typeof TIMED_OUT>((res) => {
      timer = setTimeout(() => res(TIMED_OUT), opts.timeoutMs);
    });
    const raced = await Promise.race([boot, deadline]);
    clearTimeout(timer);
    const timedOut = raced === TIMED_OUT;
    let error = timedOut ? null : raced;
    const unsettled = !timedOut
      ? []
      : await withTimeout(
          page.evaluate(() => (window as unknown as CosmoMapWindow).__cosmomap?.unsettled() ?? []),
          BROWSER_CALL_TIMEOUT_MS,
          'asking what is unsettled',
        ).catch(() => []);

    let path: string | null = null;
    try {
      let image: Buffer | undefined;
      // The canvas alone, so hidden UI leaves no chrome; only a booted page has the hook.
      if (opts.hideUi && !timedOut && error === null) {
        image = await withTimeout(
          readCanvas(page, opts.format),
          BROWSER_CALL_TIMEOUT_MS,
          'reading the canvas',
        ).catch((err: unknown) => {
          console.warn(
            `shot: canvas readback failed (${err instanceof Error ? err.message : err}); ` +
              'taking a page screenshot instead',
          );
          return undefined;
        });
      }
      image ??= await page.screenshot({
        type: opts.format,
        ...(opts.format === 'jpeg' ? { quality: SHOT_JPEG_QUALITY } : {}),
        timeout: opts.timeoutMs,
      });
      const target = resolve(opts.outPath);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, image);
      path = target;
    } catch (err) {
      error ??= err instanceof Error ? err.message : String(err);
    }
    return { path, booted, timedOut, unsettled, error, pageErrors };
  } finally {
    await withTimeout(context.close(), BROWSER_CALL_TIMEOUT_MS, 'closing the page').catch(() => {});
  }
}
