import { describe, expect, it } from 'vitest';

import { pageTargetsOnOrigins } from '../../../tools/phone/pageTargetsOnOrigins';

const targets = [
  { type: 'page', url: 'https://cosmomap.org/#focus=body-saturn' },
  { type: 'page', url: 'https://cosmomap.org.evil.io/' },
  { type: 'page', url: 'https://192.168.1.5:4443/?a=1' },
  { type: 'page', url: 'https://example.org/' },
  { type: 'service_worker', url: 'https://cosmomap.org/sw.js' },
  { type: 'page', url: 'about:blank' },
];

describe('pageTargetsOnOrigins', () => {
  it('matches the whole origin of page tabs only, never other origins or non-pages', () => {
    const hit = pageTargetsOnOrigins(targets, [
      'https://cosmomap.org/',
      'https://192.168.1.5:4443',
    ]);
    expect(hit.map((t) => t.url)).toEqual([
      'https://cosmomap.org/#focus=body-saturn',
      'https://192.168.1.5:4443/?a=1',
    ]);
  });
});
