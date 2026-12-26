/**
 * The shot manifest against the app and the site. A link the app's parser
 * reads as "home" would make the runner publish a picture of the wrong place
 * without failing; an id nothing shows is a committed image nobody sees.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { SITE_SHOTS } from '../../../packages/website/src/data/siteShots';
import { linkIntentFrom } from '../../../src/utils/url/linkIntentFrom';
import { composeHashParams } from '../../../src/utils/url/composeHashParams';
import { parseHashParams } from '../../../src/utils/url/parseHashParams';
import { siteShotActions } from '../../../tools/site/utils/siteShotActions';
import { siteShotUrl } from '../../../tools/site/utils/siteShotUrl';

const ROOT = resolve(import.meta.dirname, '../../..');
const sourceOf = (dir: string): string =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(astro|mdx|tsx?)$/.test(file) && !file.endsWith('siteShots.ts'))
    .map((file) => readFileSync(join(ROOT, dir, file), 'utf8'))
    .join('\n');
const consumers = sourceOf('packages/website/src') + sourceOf('tools/site');

describe('shot manifest', () => {
  it('ids are unique', () => {
    const ids = SITE_SHOTS.map((shot) => shot.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a picture the pages show has words for it; a thumbnail has its place name instead', () => {
    for (const shot of SITE_SHOTS.filter((s) => !s.id.startsWith('place-'))) {
      expect(shot.title, shot.id).not.toBe('');
      expect(shot.alt, shot.id).not.toBe('');
    }
  });

  // The label prints the title as a heading and adds the credit's full stop itself; the sentences bring their own.
  it('label parts carry the punctuation the label expects', () => {
    for (const shot of SITE_SHOTS) {
      expect(shot.title, shot.id).not.toMatch(/\.$/);
      if (shot.credit !== undefined) expect(shot.credit, shot.id).toMatch(/[^.]$/);
      for (const sentence of [shot.caption, shot.drawn]) {
        if (sentence !== undefined) expect(sentence, shot.id).toMatch(/\.$/);
      }
    }
  });
});

describe('every shot', () => {
  it('the app parses its link as a place to go, with a pinned time where it names one', () => {
    const offenders = SITE_SHOTS.flatMap((shot) => {
      const intent = linkIntentFrom(shot.link);
      if (intent.view.kind === 'home') return [`${shot.id}: the app reads the link as home`];
      const t = parseHashParams(shot.link).get('t');
      return t !== undefined && intent.t !== Date.parse(t) ? [`${shot.id}: pinned time lost`] : [];
    });
    expect(offenders).toEqual([]);
  });

  it('is shown by a page or used by a tool', () => {
    const offenders = SITE_SHOTS.filter(
      (shot) => !consumers.includes(`'${shot.id}'`) && !consumers.includes(`"${shot.id}"`),
    ).map((shot) => `${shot.id}: no page or tool names it`);
    expect(offenders).toEqual([]);
  });

  it('its settings turn into actions and its address opens the link and its layers, unless the runner starts a tour step itself', () => {
    const offenders = SITE_SHOTS.flatMap((shot) => {
      if (siteShotActions(shot).length === 0) return [`${shot.id}: no actions`];
      const url = siteShotUrl('http://localhost:1/', shot);
      if (url.startsWith('http://localhost:1/?cinema') !== (shot.settings?.ui !== true))
        return [`${shot.id}: address does not open the cinema view as its settings say`];
      const params = new Map(parseHashParams(url.slice(url.indexOf('#') + 1)));
      params.delete('layers');
      const opened = url.includes('#') ? composeHashParams(params) : '';
      return opened === (shot.settings?.tourStep === undefined ? shot.link : '')
        ? []
        : [`${shot.id}: address opens ${opened}, not its link`];
    });
    expect(offenders).toEqual([]);
  });
});
