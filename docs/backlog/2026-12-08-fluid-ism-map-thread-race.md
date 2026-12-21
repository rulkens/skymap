# The fluid ISM map differs on every page load

With identical inputs the Milky Way v2 field's dust differs between page loads, so two loads
cannot be compared and a recorded tour is not reproducible. The cause is found and a fix is
tested; it wants its own PR (owner's ruling, 2026-12-08), because it freezes one dust pattern out
of the family seen so far and that pattern deserves a look.

## Cause

`src/services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl`, entry `cs`: each 16×16
workgroup builds a shared list of nearby events, `sharedEventIdx`, and its 256 invocations claim
slots with `atomicAdd(&sharedEventCount, 1u)`. Which invocation gets which slot depends on GPU
scheduling, so the list's order differs per run. `composedVelocity` then sums the event kicks in
list order (`velAz += …`, `velRing += …`); float addition is not associative, so the sums differ
in the last bits. 144 fluid steps amplify that, and the dust placement inverts a CDF of the map,
where a small shift moves a whole dust component to another texel.

The ISM generator "none" skips the fluid and is bit-identical. The velocity texture written and
read inside one compute pass (the earlier suspect) is not involved.

## Evidence (2026-12-08, workbench, three fresh loads each, 1400×900)

Per-pixel largest channel difference between loads, in 1/255, range over the three pairs:

| pose | run | max | mean | share over 8/255 |
| ---- | --- | --- | ---- | ---------------- |
| close | today | 29–36 | 1.05–1.46 | 2.3–4.5% |
| close | list sorted | 0 | 0 | 0% |
| in-disc | today | 52–81 | 2.97–4.60 | 13.7–23.5% |
| in-disc | list sorted | 0 | 0 | 0% |

- The ISM map readback hashes differently on every load today, and identically with the list
  sorted (also after 9 forced rebuilds in one page).
- No tile overflows `TILE_EVENT_CAP` (128) at defaults: the worst tile holds 27 events, and
  raising the cap to 1024 gives the same map. The comment above the cap says the active window
  is "~75" events; it is up to 258.
- The sorted picture is an ordinary member of today's family: it differs from a load of today by
  about as much as two loads of today differ from each other.
- Cost: a rebuild goes from about 80 ms to about 92 ms, once per rebuild, not per frame. Whether
  the sort or the third barrier costs it was not separated.

## The tested fix

```diff
diff --git a/src/services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl b/src/services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl
index 0475d9cff..5c184c107 100644
--- a/src/services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl
+++ b/src/services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl
@@ -374,6 +374,22 @@ fn cs(
   workgroupBarrier();
   let cullCount = min(atomicLoad(&sharedEventCount), TILE_EVENT_CAP);
 
+  // TEMP DIAGNOSTIC -- DO NOT COMMIT (patch A): the atomicAdd slot claim above
+  // is scheduling-ordered, so sort the list to make the per-texel float sum
+  // in composedVelocity run in one fixed order.
+  if (localIndex == 0u) {
+    for (var sortSlot = 1u; sortSlot < cullCount; sortSlot++) {
+      let sortKey = sharedEventIdx[sortSlot];
+      var insertSlot = sortSlot;
+      while (insertSlot > 0u && sharedEventIdx[insertSlot - 1u] > sortKey) {
+        sharedEventIdx[insertSlot] = sharedEventIdx[insertSlot - 1u];
+        insertSlot--;
+      }
+      sharedEventIdx[insertSlot] = sortKey;
+    }
+  }
+  workgroupBarrier();
+
   if (any(gid.xy >= dims)) {
     return;
   }
```

## For the PR

- A check that fails today: the GPU probe (`npm run galaxy-renderer:probe`) rebuilds the map
  twice and compares the readback.
- The owner's eye on the frozen pattern at the workbench poses.
- Correct the comment above `TILE_EVENT_CAP`.
