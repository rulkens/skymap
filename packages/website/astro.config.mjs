/**
 * Website — Astro config. The site owns the root of `dist/`; the app and the dev-tool pages
 * sit beside it in their own subfolders (tools/utils/io/toolPages.ts, docs/DEPLOY.md).
 *
 * The build ships no publicDir of its own: shared statics (`/fonts`, `/favicon.svg`,
 * `/images/featured`) are root files of the app build and pages reference them
 * root-absolute. In dev, `devRootStatics` serves the repo's `public/` in their place.
 *
 * `envDir` is the repo root so `VITE_DATA_BASE_URL` (committed in `.env.production`)
 * reaches the pages the same way it reaches the app.
 */
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { createIndex } from 'pagefind';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { DEV_PORTS } from '../../tools/utils/io/devPorts.ts';
import { distDir } from '../../tools/utils/io/distDir.ts';
import { customMedia } from '../../tools/site/customMedia.ts';
import { feedbackPlugin } from '../../tools/site/feedbackPlugin.ts';
import { jsxSourceAttributes } from '../../tools/site/jsxSourceAttributes.ts';
import { reviewPlugin } from '../../tools/site/reviewPlugin.ts';
import { toolPages } from '../../tools/utils/io/toolPages.ts';
import { SITE_SHOTS_DIR } from '../../tools/site/SITE_SHOTS_DIR.ts';
import { shotFiles } from '../../tools/site/shotFiles.ts';
import { BASE, SITE_ORIGIN } from './src/data/site.ts';
import { robotsTxt } from './src/utils/robotsTxt.ts';
import { sitemapXml } from './src/utils/sitemapXml.ts';

const publicDir = resolve(import.meta.dirname, '../../public');

const devRootStatics = {
  name: 'dev-root-statics',
  hooks: {
    'astro:config:setup': ({ command, updateConfig }) => {
      if (command === 'dev')
        updateConfig({
          publicDir: pathToFileURL(`${publicDir}/`),
          // The feedback and review endpoints (src/dev/feedback, src/dev/review) ride the dev server only,
          // as does the source pointer on React elements that feedback notes read.
          vite: {
            plugins: [
              jsxSourceAttributes(resolve(import.meta.dirname, 'src')),
              feedbackPlugin(`${BASE}__feedback`),
              reviewPlugin(BASE),
            ],
          },
        });
    },
  },
};

const crawlFiles = {
  name: 'crawl-files',
  hooks: {
    'astro:build:done': ({ dir, pages }) => {
      // The app is a page of the app build, not of Astro's, so it is not in `pages`.
      const urls = [
        ...pages.map((p) => new URL(p.pathname, SITE_ORIGIN + BASE).href),
        `${SITE_ORIGIN}/${toolPages.app}/`,
      ].filter((u) => !u.endsWith('/404/'));
      writeFileSync(join(fileURLToPath(dir), 'sitemap.xml'), sitemapXml(urls));
      writeFileSync(
        join(fileURLToPath(dir), 'robots.txt'),
        robotsTxt(`${SITE_ORIGIN}/sitemap.xml`),
      );
    },
  },
};

// The search index is cut from the built pages, into the build itself, so it follows base and outDir like they do.
// Only the text of a docs page is in it: the element that carries `data-pagefind-body` (layouts/Docs.astro).
const searchIndex = {
  name: 'search-index',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const out = fileURLToPath(dir);
      const { index, errors } = await createIndex();
      if (!index) throw new Error(`pagefind: ${errors.join('; ')}`);
      await index.addDirectory({ path: out });
      const { outputPath } = await index.writeFiles({ outputPath: join(out, 'pagefind') });
      // Pagefind also writes its ready-made interfaces; the site draws its own (components/docs/DocsSearch/DocsSearch.tsx).
      for (const name of readdirSync(outputPath))
        if (/-ui\.|-highlight\./.test(name)) rmSync(join(outputPath, name));
      logger.info(`search index written to ${outputPath}`);
    },
  },
};

// CSS-module class names are `{folder}-{class}` with no content hash. Every component sits in a folder of
// its own (components/site/Nav/Nav.module.css), so the folder is already a unique prefix and the compiled CSS
// stays readable; the stylesheet file name still carries the hash that busts caches. Same rule as
// ~/Development/web/rulkens.com/astro.config.ts.
const generateScopedName = (name, file) => `${basename(dirname(file))}-${name}`;

export default defineConfig({
  site: SITE_ORIGIN,
  base: BASE,
  outDir: distDir,
  trailingSlash: 'always',
  // The whole stylesheet is under 6 KB compressed: inlined, it saves the one render-blocking round trip.
  build: { format: 'directory', inlineStylesheets: 'always' },
  server: { port: DEV_PORTS.website },
  // One accent on the page: a code block is set in the mono face and not coloured by token.
  markdown: { syntaxHighlight: false },
  integrations: [react(), mdx(), devRootStatics, crawlFiles, searchIndex],
  vite: {
    envDir: resolve(import.meta.dirname, '../..'),
    // `npm run build` writes the app and the tool pages into dist/ first; the app's build is the one that empties it.
    build: { emptyOutDir: false },
    // The shots are the site's own public/ files, which the build copies as they are; the pages get their listing.
    plugins: [shotFiles(resolve(import.meta.dirname, '../..', SITE_SHOTS_DIR), BASE)],
    // `@media (--narrow)` and the other names of src/data/media.ts (tools/site/customMedia.ts).
    css: { modules: { generateScopedName }, postcss: { plugins: [customMedia()] } },
  },
});
