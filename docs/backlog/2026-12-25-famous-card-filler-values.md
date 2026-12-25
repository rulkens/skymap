# A famous galaxy's card shows filler values

**Status:** `ready`, filed 2026-12-25.

## Ask

A famous galaxy's card shows a value only when it is measured, under its right
name. Seen on M104 (`#focus=m104`), 2026-12-25.

## Current state

- **Redshift 0.0000 and "0 km/s away".** The seed has no redshift field (0 of 81
  entries). `tools/famous/buildFamous.ts:162` allocates `spectroscopicZ` and
  never writes it, and `buildGalaxyInfo.ts:64` takes that finite 0 instead of
  its position-derived fallback. M104 recedes at about 1,090 km/s heliocentric.
  The expansion script's HyperLEDA cache holds that as column `v` (1087.5 ± 4.9
  for NGC 4594); `v3k` (1429.8), which the script reads, is in the CMB frame.
- **"g-r 0.57, r-i 3.60".** `buildFamous.ts:217-219` stores B, V and K in
  `magG`, `magR` and `magI`, because the renderer needs a brightness. The card
  therefore shows B−V and V−K under SDSS names, and "Apparent mag (g)" is B.
- **ObjID 40.** `buildFamous.ts:175` writes the row number as a placeholder.

## Direction

Hide redshift, velocity and ObjID when absent (a measured redshift would come
from `v`). Label the magnitudes and colours by their real bands, or hide them.
Look first at what else reads those columns: point colour, brightness, lookback
time, distance text.
