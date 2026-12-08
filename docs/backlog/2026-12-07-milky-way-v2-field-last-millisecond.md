# Milky Way v2 field: the last millisecond

The perf pass of 2026-12-07 (PR #1212, plan
`docs/superpowers/plans/completed/2026-12-07-milky-way-v2-field-perf.md`) took the field from
4.9–18.2 ms to 1.5–2.9 ms per frame at seven workbench poses. The target was 2 ms at every pose.
Every lever that keeps the picture is spent; what is left trades look for time, so each needs the
owner's eye.

## Where it stands

ms per frame, galaxy workbench, 2800×1800 (`npm run galaxy-renderer:perf`). About 0.5 ms of each
figure is the workbench frame outside the field.

| overview | edge-on | close | in-disc | core | sun-centre | sun-anticentre |
| -------- | ------- | ----- | ------- | ---- | ---------- | -------------- |
| 1.86     | 1.88    | 2.47  | 2.40    | 2.25 | 2.89       | 1.47           |

The app draws no v2 field within about 200 pc of the Sun or near the galactic centre (the
`milkyWayDisk` distance bands), so the two Sun poses and the core pose are workbench poses only.

## Options, measured

| option | saves (ms) | cost to the look | where it lives |
| ------ | ---------- | ---------------- | -------------- |
| Young tier at divisor 3 | 0.6 overview, 0.1 edge-on, 0.7 close | softer grain | a slider today |
| Young tier at divisor 4 | 0.9, 0.6, 0.95 | softer still | a slider today |
| Mipped star grain | about 0.65, 0.4, 0.8 | arm speckle becomes smooth wisps; tier 11–18% brighter | `parked/mw-perf-grain` |
| Dust map at divisor 10 | 1.2–1.3 inside the disc | softer dust | a slider today |
| Footprint-matched dust noise mip | 0.55–0.77 core, 0.3–0.4 close | softer dust; not built, no picture | — |
| Per-ray edge-on gate for the dust detail | 0.3 core | the detail fades per ray, not per camera | first commit of `parked/mw-perf-direction-cache` |
| Eye-inside components at quarter resolution | up to 0.6 at sun-centre | none if the dust is re-applied at composite (three more targets) | not built |
| Direction cache (cube maps round a still eye) | served frame 0.4–0.9 inside the disc | a mean 0.25/255 step when it starts serving at the 1e-3 floor; 61–118 MB | `parked/mw-perf-direction-cache` |

**First follow-up:** the mipped star grain. The owner looked at it on 2026-12-08 and ruled that with
some tuning it looks good enough to land, as its own PR after #1212.

The direction cache works in the workbench and behind a setting in the app, but the owner ruled it
needs more care to be integrated properly: the recorder is direct only because the setting defaults
off, and its gain octave shows at the 1e-3 floor.

## Measured and dead

- Exp-free erfc: 0.03 ms.
- Per-instance work in flat varyings: costs 0.5–2 ms (`parked/mw-perf-task2`).
- A dust optical-depth floor: inert on top of the carve-edge cut (`parked/mw-perf-task6`).
- One merged pass for eye-inside components, merged composites, routing smooth field components to
  a lower resolution: under 0.4 ms each.

## Tooling

The fragment census and pass-ablation driver that produced these figures are on
`parked/mw-perf-census`; the census does not model the carve-edge cut.
