# Famous-galaxy photos are shown without credit

**Problem.** The app shows one press or amateur photograph per famous galaxy (78),
and names neither its author nor its licence. Of the 78 records, 62 are CC BY or
CC BY-SA, which require credit; NOIRLab asks for it "in a visible way"
(`ATTRIBUTIONS.md:1274-1278`). Three records have the licence `unknown`.

**What is shown today.**
- The info card draws the picture with no credit line:
  `src/layers/galaxyCatalog/card/ui/GalaxyDetailCard/GalaxyDetailCard.tsx:56-63`.
- The sidecar type the card reads has no author, licence or source field:
  `src/@types/loading/FamousGalaxyMetaEntry.d.ts`.
- The splash screen credits data sources, not these pictures:
  `src/components/Splash/Splash.tsx:176-195`.
- The website's credits page is generated from `ATTRIBUTIONS.md`, whose entry
  says "Many authors" and points at the override file
  (`ATTRIBUTIONS.md:1256-1257`); no photograph is named.

**What exists.** `data/seeds/famous_curated_overrides.json` holds `author`,
`license` and `sourceUrl` for every picture.

**Options.**
1. A credit line on the galaxy's info card, under the picture: author, licence,
   link to the source. Recommended: it is where the picture is seen. Needs the
   three fields carried into the famous meta sidecar (`tools/famous/buildFamous.ts`).
2. A credits page listing all 78. One place to keep right, but the credit is not
   beside the picture, and the in-scene textures point nowhere.

Settle the three `unknown` licences in the same pass.
