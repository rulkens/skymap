/** A path inside the site, under the configured `base` (`/`). */
export function sitePath(path: string): string {
  return import.meta.env.BASE_URL.replace(/\/$/, '') + path;
}
