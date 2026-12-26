/**
 * The built site's head and crawl files: the robots meta, the canonical and
 * structured-data origin, the sitemap and robots.txt, and the asset directories
 * public/_headers caches. This builds the site into a scratch directory and
 * reads what came out. Runs under `npm run site:built`, not `npm test`: an
 * astro build takes ~10 s.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DISPLAY_FONT_UNICODES } from '../../../packages/website/src/data/displayFontUnicodes';

const siteDir = resolve(import.meta.dirname, '../../../packages/website');
// Not os.tmpdir(): astro renames prerendered assets into outDir, and on CI /tmp
// is another filesystem, so the rename fails with EXDEV.
const scratchDir = resolve(import.meta.dirname, '../../../node_modules/.cache/cosmomap-site-build');
const ORIGIN = 'https://cosmomap.org';
// Vitest's own import.meta.env, which it puts in process.env. Astro reads every variable there into the server's
// import.meta.env, so a build that inherits them renders its pages with BASE_URL '/' and DEV set.
const VITEST_ENV = ['BASE_URL', 'MODE', 'DEV', 'PROD', 'SSR'];

function build() {
  mkdirSync(scratchDir, { recursive: true });
  const out = mkdtempSync(join(scratchDir, 'site-'));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !VITEST_ENV.includes(key)),
  );
  execFileSync('npx', ['astro', 'build', '--outDir', out], { cwd: siteDir, env, stdio: 'pipe' });
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  const tag = (re: RegExp) => html.match(re)?.[1];
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    (m) => JSON.parse(m[1]!),
  );
  return { out, html, tag, jsonLd };
}

let built: ReturnType<typeof build>;

beforeAll(() => {
  built = build();
}, 120_000);

afterAll(() => rmSync(scratchDir, { recursive: true, force: true }));

describe('crawl files and caching', () => {
  it('is indexable, canonical at the root, with a sitemap and robots.txt naming it', () => {
    expect(built.html).not.toContain('noindex');
    expect(built.html).toContain('<link rel="sitemap" href="/sitemap.xml">');
    expect(built.tag(/<link rel="canonical" href="([^"]+)"/)).toBe(`${ORIGIN}/`);
    expect(readFileSync(join(built.out, 'sitemap.xml'), 'utf8')).toContain(`<loc>${ORIGIN}/</loc>`);
    expect(readFileSync(join(built.out, 'sitemap.xml'), 'utf8')).toContain(
      `<loc>${ORIGIN}/app/</loc>`,
    );
    expect(readFileSync(join(built.out, 'robots.txt'), 'utf8')).toContain(
      `Sitemap: ${ORIGIN}/sitemap.xml`,
    );
    expect(built.jsonLd.map((n) => n['@id'])).toContain(`${ORIGIN}/#website`);
  });

  it('serves its assets from /_astro/, the directory public/_headers caches', () => {
    expect(built.html).toContain('"/_astro/');
    const headers = readFileSync(resolve(siteDir, '../../public/_headers'), 'utf8');
    expect(headers).toMatch(/^\/_astro\/\*\n\s+Cache-Control: .*immutable/m);
    // Below `/*.js`, or the search worker keeps that rule's year (public/_headers says why).
    expect(headers).toMatch(/^\/\*\.js\n[\s\S]*^\/pagefind\/\*\n\s+! Cache-Control\n/m);
    expect(existsSync(join(built.out, 'pagefind/pagefind-worker.js'))).toBe(true);
  });

  // The shots skip the bundler: a page names them by hand, so a file the build left out is a broken picture.
  it('serves its shots from /shots/, cached for a year, and the build holds every one it names', () => {
    const shots = [...built.html.matchAll(/\/shots\/([^\s",]+)/g)].map((m) => m[1]!);
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.filter((file) => !existsSync(join(built.out, 'shots', file)))).toEqual([]);
    const headers = readFileSync(resolve(siteDir, '../../public/_headers'), 'utf8');
    expect(headers).toMatch(/^\/shots\/\*\n\s+Cache-Control: .*immutable/m);
  });
});

describe('head of the build', () => {
  it('has a 20 to 60 character title, a 70 to 155 character description and en-GB', () => {
    const { html, tag } = built;
    expect(tag(/<title>([^<]+)<\/title>/)!.length).toBeGreaterThanOrEqual(20);
    expect(tag(/<title>([^<]+)<\/title>/)!.length).toBeLessThanOrEqual(60);
    const description = tag(/<meta name="description" content="([^"]+)"/)!;
    expect(description.length).toBeGreaterThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(html).toContain('<html lang="en-GB">');
  });

  // A search engine cuts a longer title or description, and two pages with one title cannot be told apart in its list.
  it('gives every page one h1, a title of its own up to 60 characters and a description up to 155', () => {
    const pages = readdirSync(built.out, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.html'))
      .map((name) => {
        const page = readFileSync(join(built.out, name), 'utf8');
        // An entity is one character on the results page.
        const text = (re: RegExp) => (page.match(re)?.[1] ?? '').replace(/&#?\w+;/g, '.');
        return {
          name,
          title: text(/<title>([^<]+)<\/title>/),
          description: text(/<meta name="description" content="([^"]+)"/),
          h1: page.match(/<h1[\s>]/g)?.length,
        };
      });
    expect(pages.length).toBeGreaterThan(20);
    const titles = pages.map((page) => page.title);
    expect(titles.filter((title, i) => titles.indexOf(title) !== i)).toEqual([]);
    expect(
      pages.filter(
        (page) =>
          page.h1 !== 1 ||
          page.title.length === 0 ||
          page.title.length > 60 ||
          page.description.length === 0 ||
          page.description.length > 155,
      ),
    ).toEqual([]);
  });

  it('has one canonical, complete social tags and parseable structured data', () => {
    const { html, jsonLd } = built;
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    for (const key of ['og:image:width', 'og:image:height', 'og:image:alt', 'og:locale'])
      expect(html, key).toContain(`property="${key}"`);
    for (const key of [
      'twitter:title',
      'twitter:description',
      'twitter:image',
      'twitter:image:alt',
    ])
      expect(html, key).toContain(`name="${key}"`);
    expect(jsonLd.map((n) => n['@type']).sort()).toEqual(['Person', 'WebApplication', 'WebSite']);
  });

  // The display face is a subset: a character outside it would render in a fallback serif mid-word.
  it('prints no character the display font subset lacks', () => {
    const ranges = DISPLAY_FONT_UNICODES.split(',').map((range) =>
      range
        .slice(2)
        .split('-')
        .map((hex) => parseInt(hex, 16)),
    );
    const text = built.html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '');
    const missing = [...new Set(text)].filter((char) => {
      const code = char.codePointAt(0)!;
      return code > 0x7e && !ranges.some(([from, to = from]) => code >= from! && code <= to!);
    });
    expect(missing).toEqual([]);
  });
});
