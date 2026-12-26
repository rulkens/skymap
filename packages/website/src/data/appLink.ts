import { toolPages } from '../../../../tools/utils/io/toolPages';

/** The only place the site spells the app's base path. */
export const APP_BASE = `/${toolPages.app}/`;

/** The launch control's words (components/shared/links/OpenApp/OpenApp.tsx), for copy that quotes them. */
export const OPEN_APP_LABEL = 'Open app';

// The site's dev server has no app beside it, so there its links open the live app; builds and tests stay root-absolute.
// A tool run under tsx (the press kit) has no `import.meta.env`.
const APP_ORIGIN =
  import.meta.env?.MODE === 'development' ? String(import.meta.env.SITE).replace(/\/$/, '') : '';

/**
 * Root-absolute URL of the app (absolute to the live site on the dev server), with an optional
 * deep-link hash (`focus=body-earth`, no leading `#`) and an optional query flag (`dome`), which
 * the app reads before the hash. A link renders it through AppLink; a copied or printed address is
 * utils/appAddress.ts, which is absolute everywhere.
 */
export function appLink(hash?: string, query?: string): string {
  return `${APP_ORIGIN}${APP_BASE}${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`;
}
