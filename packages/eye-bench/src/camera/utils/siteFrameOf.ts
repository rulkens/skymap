import { findByIdOrThrow } from '../../../../../src/utils/object/findByIdOrThrow';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { SITE_FRAMES } from '../data/siteFrames.constant';

/** The site row an id names; a link's `site=` is checked against the rows when it is read. */
export function siteFrameOf(id: string): SiteFrame {
  return findByIdOrThrow(SITE_FRAMES, id, 'siteFrameOf');
}
