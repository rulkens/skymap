/**
 * launchFirefox — Playwright's own Firefox build, for checking the app under
 * naga (Firefox's WGSL compiler) rather than Chromium's Tint. It runs WebGPU
 * with no prefs on a machine with a GPU. Unlike `launchChromium` there is no
 * fallback: Firefox has no software adapter, so no adapter fails the launch.
 */
import { firefox, type Browser } from '@playwright/test';
import { hasWebGpuAdapter } from './hasWebGpuAdapter';
import { withTimeout } from '../async/withTimeout';

/** A healthy probe takes well under a second. */
const PROBE_TIMEOUT_MS = 20_000;

export async function launchFirefox(): Promise<Browser> {
  let browser: Browser;
  try {
    browser = await firefox.launch();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes("Executable doesn't exist")) throw err;
    throw new Error("Playwright's Firefox is not installed: run 'npx playwright install firefox'");
  }
  let adapter = false;
  try {
    adapter = await withTimeout(
      hasWebGpuAdapter(browser),
      PROBE_TIMEOUT_MS,
      'the Firefox WebGPU adapter probe',
    );
  } finally {
    if (!adapter) await withTimeout(browser.close(), 5_000, 'closing Firefox').catch(() => {});
  }
  if (!adapter) {
    throw new Error('Firefox found no WebGPU adapter (no GPU?); it has no software fallback');
  }
  return browser;
}
