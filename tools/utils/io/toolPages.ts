/**
 * toolPages — the pages (the app, the dev tools) shipped as subpaths beside the website, which
 * owns the root (docs/DEPLOY.md): one entry per page, value = its dist/ subfolder and URL
 * prefix (skymap.rulkens.com/<value>/). Consumed by each page's vite config for its `outDir`,
 * so page and folder can never drift apart.
 */
export const toolPages = {
  app: 'app',
  galaxyRenderer: 'galaxy',
  mcpmWorkbench: 'mcpm',
  flowWorkbench: 'flow',
} as const;
