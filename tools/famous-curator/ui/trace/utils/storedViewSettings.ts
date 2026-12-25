import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { DEFAULT_VIEW_SETTINGS } from '../data/defaultViewSettings.constant';
import { VIEW_SETTINGS_KEY } from '../data/viewSettingsKey.constant';

export function storedViewSettings(): TraceViewSettings {
  const stored = JSON.parse(
    localStorage.getItem(VIEW_SETTINGS_KEY) ?? '{}',
  ) as Partial<TraceViewSettings>;
  return { ...DEFAULT_VIEW_SETTINGS, ...stored };
}
