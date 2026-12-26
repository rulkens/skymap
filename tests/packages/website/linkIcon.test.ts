import { describe, expect, it } from 'vitest';

import { linkIcon } from '../../../packages/website/src/utils/linkIcon';

describe('linkIcon', () => {
  it.each([
    ['/', 'visitor'],
    ['/classroom/', 'classroom'],
    ['/domes/#contact', 'dome'],
    ['/docs/', 'docs'],
    ['/docs/guide/sharing/', 'docs'],
    // A deeper page with an icon of its own is found before the section it is in.
    ['/docs/cite/', 'cite'],
    ['/docs/credits/', 'credits'],
    ['https://github.com/rulkens/cosmomap/issues', 'code'],
    ['https://www.cosmos.esa.int/web/gaia/dr3', 'outbound'],
  ])('%s carries %s', (href, icon) => {
    expect(linkIcon(href)).toBe(icon);
  });

  it.each(['#contact', '/_astro/saturn-1920.abc.webp', '/app/'])(
    '%s keeps the plain marker',
    (href) => {
      expect(linkIcon(href)).toBeUndefined();
    },
  );
});
