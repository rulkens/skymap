/**
 * Attach `pageerror` + `console.error` listeners to `page` and return the
 * array they fill as events fire — live, so callers read it AFTER the page
 * has run for a while, not right after this call. Both browsers log an
 * uncaptured WebGPU error as a console *warning*: Firefox prefixed with
 * `Uncaptured WebGPU error:`, Chromium (Dawn) as the message followed by its
 * ` - While calling [Device]…` context lines. Those count as errors too.
 */
import type { Page } from '@playwright/test';

const WEBGPU_WARNING = /Uncaptured WebGPU error:|\n - While /;

export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`error: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    else if (msg.type() === 'warning' && WEBGPU_WARNING.test(msg.text())) {
      errors.push(`webgpu: ${msg.text()}`);
    }
  });
  return errors;
}
