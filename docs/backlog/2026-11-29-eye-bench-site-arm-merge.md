# Merge the eye bench's site arm back into the app's

**Why.** The eye bench (`packages/eye-bench/src/camera/arms/site/`) carries its own copy of the
app's site camera arm (`src/services/engine/camera/arms/site/`), and the two have diverged. Two
copies of one arm drift further with every fix; the owner ruled "backlog line, merge later"
(2026-11-29).

**What diverged** (file-level, 2026-11-29):

- Bench only: a pivot that pans along a curved site's ground, a turn of the site frame about the
  bowl's centre (`sitePivotOf.ts`); a range floor hold (`siteFloorsHold.ts`); the arrival and
  unclamped ranges (`siteArrivalRangeM.ts`, `siteRangeM.ts`); a release band that eases the
  turntable onto the way out (`data/siteReleaseBandShare.constant.ts`).
- Both, changed: `siteCameraArm.ts`, `clampedSitePose.ts`, `steppedSitePose.ts`,
  `sitePoseFromBodyArm.ts`, `sitePoseToBodyArm.ts`.
- App only: `isSiteArm.ts`, `nudgedSitePose.ts`, `data/siteCameraArm.ts`.

**Fix.** Fold the bench's behaviour into the app's arm (the bowl pivot and release band must
leave the app's existing sites behaving as today), then delete the bench copy and point the
bench at the app's arm.
