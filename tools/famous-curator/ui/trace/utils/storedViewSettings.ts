import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { DEFAULT_VIEW_SETTINGS } from '../data/defaultViewSettings';
import { VIEW_SETTINGS_KEY } from '../data/viewSettingsKey';

export function storedViewSettings(): TraceViewSettings {
  // `unwrapped` is the polar view's name in settings stored before it was renamed.
  const { unwrapped, ...stored } = JSON.parse(
    localStorage.getItem(VIEW_SETTINGS_KEY) ?? '{}',
  ) as Partial<TraceViewSettings> & { unwrapped?: boolean };
  return {
    ...DEFAULT_VIEW_SETTINGS,
    ...(unwrapped === undefined ? {} : { polar: unwrapped }),
    ...stored,
  };
}
