import { describe, expect, it } from 'vitest';

import { pageTargetsOnOrigins } from '../../../tools/phone/pageTargetsOnOrigins';

const targets = [
  { type: 'page', url: 'https://skymap.rulkens.com/#focus=body-saturn' },
  { type: 'page', url: 'https://skymap.rulkens.com.evil.io/' },
  { type: 'page', url: 'https://192.168.1.5:4443/?a=1' },
  { type: 'page', url: 'https://example.org/' },
  { type: 'service_worker', url: 'https://skymap.rulkens.com/sw.js' },
  { type: 'page', url: 'about:blank' },
];

describe('pageTargetsOnOrigins', () => {
  it('matches the whole origin of page tabs only, never other origins or non-pages', () => {
    const hit = pageTargetsOnOrigins(targets, [
      'https://skymap.rulkens.com/',
      'https://192.168.1.5:4443',
    ]);
    expect(hit.map((t) => t.url)).toEqual([
      'https://skymap.rulkens.com/#focus=body-saturn',
      'https://192.168.1.5:4443/?a=1',
    ]);
  });
});
