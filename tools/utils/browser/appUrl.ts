import type { ShotLink } from '../../shot/@types/ShotLink';
import { toolPages } from '../io/toolPages';

/** The app's deep link for `link` on `origin`, the server a tool talks to; the website owns `/`. */
export function appUrl(origin: string, link: ShotLink): string {
  return `${origin}/${toolPages.app}/${link.search === '' ? '' : `?${link.search}`}${link.hash === '' ? '' : `#${link.hash}`}`;
}
