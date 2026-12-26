# Hiding "Famous Star" also hides the 85 brightest stars

**Problem.** The star bake subtracts every famous star from the catalog, by Gaia id
and by HIP (`tools/stars-rs/src/input/population/dedup.rs`, `famous_gaia_subtraction`), so
each of the 85 famous stars is baked once, as the famous body. Before, the catalog
copy stayed and the body drew over it. Now:

- **Toggle gap.** `famousStar` and `gaiaStars` are separate items in
  `settings.starCatalogs.items`. Switching "Famous Star" off removes Sirius,
  Canopus and the other 83 from the sky; no catalog copy is left to draw.
- **Band gap.** The famous set fades by the backdrop band of `solar-neighbourhood`:
  the extent is 2.3 kpc (eta Car), so it is full until 4.6 kpc and gone at 23 kpc.
  The survey fades over 8 to 25 kpc. Between 4.6 and 25 kpc the 85 stars are dimmer
  than the survey around them, or missing, and their flux is gone from the survey's
  aggregate blobs. Visually minor: at those distances they are sub-threshold points.

The survey shader has no famous mask, so the bake subtraction is the only dedup.

**Fix shape.** Ship the catalog copies with a per-record famous flag, and hide them
at runtime only while the famous body draws (gated on the famous item's fade). That
touches the star record format, the survey shader, stratify and the pick path.
Growing the format needs the owner's yes. Smaller alternative for the band gap
alone: align the famous backdrop band with the survey band; it changes the
visibility semantics the band exists for and leaves the toggle gap open.

**Status.** The owner accepted the gap for now (stars-rs v2 port).
