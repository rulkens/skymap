# Retire the old `skymap` hosts

**Why.** The CosmoMap rename (plan `2026-12-20-cosmomap-rename`) left `skymap.rulkens.com` (Worker `skymap`) and `skymap-data.rulkens.com` (bucket `skymap-data`) serving a frozen copy, because Cloudflare renames neither. The frozen copy keeps old links working for a while; it is not meant to stay.

**Waits for.** The owner's call that the parallel period is over. Nothing in the repo triggers it.

**Steps.**

1. Redirect rule on `rulkens.com`: `skymap.rulkens.com/*` → 301 → `https://cosmomap.org/app/${1}`, query kept. Root deep links need the path added: `/?…#…` → `/app/?…#…` (the hash survives a 301 in browsers).
2. Redirect rule: `skymap-data.rulkens.com/*` → 301 → `https://data.cosmomap.org/${1}`. Old installed desktop kiosks and old cached builds fetch from it, so check the access logs first.
3. After the redirects have run a while, delete the `skymap` Worker and the `skymap-data` bucket (empty it first), and drop the old CORS and lifecycle rules with them.
4. Remove the "Old hosts" section of `docs/DEPLOY.md`.
