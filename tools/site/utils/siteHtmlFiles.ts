import { readdirSync } from 'node:fs';
import { posix, sep } from 'node:path';

import { toolPages } from '../../utils/io/toolPages';

// The site owns the root of dist/, but the app, the dev-tool pages and the remote page are built beside it.
const NOT_SITE = new Set<string>([...Object.values(toolPages), 'remote.html']);

/** The website's HTML files in a build at `dir`, as `/`-separated paths relative to it. */
export function siteHtmlFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split(sep).join(posix.sep))
    .filter((file) => file.endsWith('.html') && !NOT_SITE.has(file.split('/')[0]!));
}
