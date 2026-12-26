/**
 * clampVolumeContrast — single source of truth for the contrast bound on a
 * scalar-volume overlay.
 *
 * ### Why a floor of 1
 *
 * `applyContrastWindow` (`scalarVolume/transfer.wesl`) cuts a deadband of
 * 1 − 1/contrast, clamped at 0, so every value below 1 draws the same as 1.
 * The floor makes a restored or programmatic value below 1 read as what it
 * shows, and keeps the shader's 1 / contrast away from 0.
 *
 * ### Why a ceiling of 16
 *
 * 16× contrast already maps a tightly-packed dynamic range into a nearly
 * binary on/off ramp.  The slider exposed in SettingsPanel caps at a tighter
 * visual range (~4–8×); this setter API stays permissive so programmatic
 * callers (demo presets, automated tests) can explore the full physical range
 * without the UI ceiling blocking them.
 */
export function clampVolumeContrast(value: number): number {
  return Math.max(1, Math.min(16, value));
}
