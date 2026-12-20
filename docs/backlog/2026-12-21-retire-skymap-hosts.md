# Retire the old `skymap` hosts

**Why.** The CosmoMap rename (plan `2026-12-20-cosmomap-rename`) left `skymap.rulkens.com` (Worker `skymap`) and `skymap-data.rulkens.com` (bucket `skymap-data`) serving a frozen copy, because Cloudflare renames neither. The frozen copy keeps old links working for a while; it is not meant to stay.

**Waits for.** The owner's call that the parallel period is over. Nothing in the repo triggers it.

**Steps.**

1. Redirect rules on `rulkens.com`, 301, in this order. The URL hash never reaches the server, but browsers carry it across a 301 whose `Location` has no fragment, so deep links keep their `#…` and no site code is needed.
   - `skymap.rulkens.com`, path exactly `/` (any query) → `https://cosmomap.org/app/` + the query.
   - `skymap.rulkens.com/home/*` → `https://cosmomap.org/*`.
   - `skymap.rulkens.com`, everything else → `https://cosmomap.org/<same path>` + the query.
2. Redirect rule: `skymap-data.rulkens.com/*` → 301 → `https://data.cosmomap.org/*`. Old installed desktop kiosks and old cached builds fetch from it, so check the access logs first.
3. After the redirects have run a while, delete the `skymap` Worker and the `skymap-data` bucket (empty it first), and drop the old CORS and lifecycle rules with them.
4. Remove the "Old hosts" section of `docs/DEPLOY.md`.
