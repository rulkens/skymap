import type { Page } from '@playwright/test';
import { appUrl } from '../utils/browser/appUrl';
import { bootHookedPage } from '../utils/browser/bootHookedPage';
import { dispatchActions } from '../utils/browser/dispatchActions';
import type { PerfScenario } from './perfScenarios';

/**
 * boot the `?perf` page with the scenario's hash, then dispatch its actions.
 * Shared by `measurePerf` and `cpuPerf`, so a scenario's setup can't differ between the two.
 * The hash is read once at boot; the actions land before the first `setPose`.
 */
export async function bootPerfScenario(
  page: Page,
  url: string,
  scenario: PerfScenario,
): Promise<void> {
  await bootHookedPage(page, appUrl(url, { search: 'perf', hash: scenario.hash ?? '' }));
  if (scenario.actions !== undefined) await dispatchActions(page, [...scenario.actions]);
}
