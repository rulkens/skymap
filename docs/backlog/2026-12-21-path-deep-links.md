# Path deep links

**Want.** `https://cosmomap.org/app/mars/`-style links instead of `#focus=…` hashes. Not designed yet.

**Constraints already known.**

- Every `/app/*` path must serve the app document. `wrangler.toml` now has `not_found_handling = "404-page"` and `run_worker_first` for `/app`; the desktop's `packages/desktop/src/main/server/resolveAppPath.ts` and its dev server need the same fallback.
- Assets are root-absolute already, so deeper paths don't break them.
- The new app does not read old `#focus=…` hashes. A hash never reaches a server, so a 301 can't translate it: at the cut the `skymap` Worker gets one final deploy, a tiny client-side redirector page that reads `location.hash` (plus the query) and `location.replace`s to the matching `cosmomap.org/app/<path>` URL. Non-root paths stay plain 301s.
- Per-object paths can enter the sitemap: an SEO and GEO win.

**Next.** Brainstorm the path grammar, how it maps to today's link state, and the hash migration.
