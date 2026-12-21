# Build the Milky Way field host on first draw

**Readiness:** `ready` · follow-up PR to #1232 (pipelines as data), owner ruling 2026-12-21.

## Problem

`milkyWayPlanner` (`src/layers/milkyWay/frame.ts:30`) calls
`runtime.fieldHost.sync(parts.field, …)` every frame. `parts.field` is only the
renderer setting (`selectMilkyWayParts`, `state/milkyWay/selectors.ts`), and
#1227 made v2 the default, so the first boot frame starts
`createGalaxyFieldHost`: the field pipelines, the noise-volume bakes and the ISM
readbacks. At the boot pose (Earth) the field draws nothing:
`milkyWayFieldAlpha` → `deriveMilkyWayCloudAlpha` is null (apparent-size band).
That work competes with Earth's textures and compiles during boot, on phones
most.

## Fix

- The planner declares `fade: 'milkyWayDisk'` (and `hasDistanceBand` if needed,
  see `FrameContentPlanner.d.ts`) and computes
  `deriveMilkyWayCloudAlpha(views[0], fade, runtime.pickCode) !== null`.
- `createFieldHostSlot.sync` builds only once the field is on AND would draw;
  a built host stays until the field part turns off (no rebuild per fade-out).
- Test: no host build at the Earth pose; the first frame with a non-null alpha
  builds; fading out does not release.

## Measure

`npm run phone -- boot` before/after against main's preview (like for like):
the CTA time, the freeze length, and when Earth's textures load.
